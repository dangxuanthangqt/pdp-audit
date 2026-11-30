// Cheap archive check for an uploaded Odoo export. An .xlsx is a zip; the loader unpacks all of it into memory
// (see odoo-rows.ts: a 6 MB export took ~800 MB and 2 s), so a small hostile upload could exhaust the server.
//
// This guard reads ONLY the zip central directory (a few KB at the end of the file) and refuses the file when
//   - the file or its declared unpacked size is above the cap,
//   - it holds an unreasonable number of entries,
//   - it is not a zip, is damaged, or lacks the two parts every workbook has.
// Cost (measured on the real 6 MB export): 9 ms and +2 MB RSS, against 2.3 s and 770 MB for validateOdooFile. One
// stat, one read of <= 64 KB + the central directory (<= MAX_CENTRAL_DIRECTORY_BYTES), no inflate: safe to call from
// a request handler. The web upload route stores the file under a byte limit, runs
// this guard, and only then enqueues the job; the worker validates and loads the workbook one file at a time.
//
// The sizes are the ones the archive declares, so declared-size bombs are refused here. An archive that lies about its
// sizes is NOT caught by this guard: exceljs only throws ("uncompressed data size mismatch") after inflating, which can
// cost the worker ~1 GB. That stays in the worker (never the web process), and lib/scan/odoo-sources.ts marks an upload
// whose load killed the worker as rejected so it is never retried in a loop.

import { open } from 'node:fs/promises';

/** The real export (19k products) is 6 MB zipped / 44 MB unpacked; 200 MB leaves room for growth and still bounds the loader. */
export const MAX_XLSX_UNCOMPRESSED_BYTES = 200 * 1024 * 1024;
/** A workbook has ~10 parts; sheets, styles and relationships stay far below this. */
export const MAX_XLSX_ENTRIES = 1000;
/** Zipped file size. The upload route should also stop reading the request body at this size. */
export const MAX_XLSX_FILE_BYTES = 100 * 1024 * 1024;
/** Central directory: ~60 bytes per entry plus names; anything bigger is not a workbook. */
const MAX_CENTRAL_DIRECTORY_BYTES = 1024 * 1024;

export interface XlsxArchiveLimits {
  maxFileBytes?: number;
  maxUncompressedBytes?: number;
  maxEntries?: number;
}

export interface XlsxArchiveStats {
  fileBytes: number;
  entries: number;
  uncompressedBytes: number;
}

export type XlsxRejectReason = 'not-a-zip' | 'corrupt' | 'not-xlsx' | 'too-many-entries' | 'too-large';

const REASON_TEXT: Record<XlsxRejectReason, string> = {
  'not-a-zip': 'the file is not a zip archive, so it is not an .xlsx workbook',
  corrupt: 'the zip archive is damaged',
  'not-xlsx': 'the zip archive is not an .xlsx workbook',
  'too-many-entries': 'the archive holds an unreasonable number of parts',
  'too-large': 'the archive is too large or would unpack to too much data',
};

/** The upload is refused. The message is generic (no path, no library text) and safe to show to the user. */
export class XlsxArchiveRejected extends Error {
  constructor(readonly reason: XlsxRejectReason) {
    super(`Odoo export rejected: ${REASON_TEXT[reason]}.`);
    this.name = 'XlsxArchiveRejected';
  }
}

const SIG_EOCD = 0x06054b50;
const SIG_ZIP64_LOCATOR = 0x07064b50;
const SIG_ZIP64_EOCD = 0x06064b50;
const SIG_CENTRAL = 0x02014b50;
const EOCD_MIN = 22;
const MAX_COMMENT = 0xffff;
const REQUIRED_PARTS = ['[Content_Types].xml', 'xl/workbook.xml'];

interface Directory {
  entries: number;
  size: number;
  offset: number;
}

/** Last EOCD signature in the tail; the archive comment may contain one, so the nearest valid one from the end wins. */
function findEocd(tail: Buffer): number {
  for (let i = tail.length - EOCD_MIN; i >= 0; i--) {
    if (tail.readUInt32LE(i) !== SIG_EOCD) continue;
    if (i + EOCD_MIN + tail.readUInt16LE(i + 20) === tail.length) return i;
  }
  return -1;
}

async function readAt(fh: Awaited<ReturnType<typeof open>>, position: number, length: number): Promise<Buffer> {
  const buf = Buffer.alloc(length);
  const { bytesRead } = await fh.read(buf, 0, length, position);
  if (bytesRead !== length) throw new XlsxArchiveRejected('corrupt');
  return buf;
}

async function locateDirectory(fh: Awaited<ReturnType<typeof open>>, fileBytes: number): Promise<Directory> {
  const tailLength = Math.min(fileBytes, EOCD_MIN + MAX_COMMENT);
  const tailStart = fileBytes - tailLength;
  const tail = await readAt(fh, tailStart, tailLength);
  const at = findEocd(tail);
  if (at < 0) throw new XlsxArchiveRejected('not-a-zip');
  let dir: Directory = { entries: tail.readUInt16LE(at + 10), size: tail.readUInt32LE(at + 12), offset: tail.readUInt32LE(at + 16) };
  if (dir.entries === 0xffff || dir.size === 0xffffffff || dir.offset === 0xffffffff) {
    const locatorAt = tailStart + at - 20;
    if (locatorAt < 0) throw new XlsxArchiveRejected('corrupt');
    const locator = await readAt(fh, locatorAt, 20);
    if (locator.readUInt32LE(0) !== SIG_ZIP64_LOCATOR) throw new XlsxArchiveRejected('corrupt');
    const zip64At = Number(locator.readBigUInt64LE(8));
    if (zip64At < 0 || zip64At + 56 > fileBytes) throw new XlsxArchiveRejected('corrupt');
    const z = await readAt(fh, zip64At, 56);
    if (z.readUInt32LE(0) !== SIG_ZIP64_EOCD) throw new XlsxArchiveRejected('corrupt');
    dir = { entries: Number(z.readBigUInt64LE(32)), size: Number(z.readBigUInt64LE(40)), offset: Number(z.readBigUInt64LE(48)) };
  }
  return dir;
}

/** Declared uncompressed size of one central-directory record, reading the Zip64 extra field when the 32-bit one is saturated. */
function declaredSize(cd: Buffer, at: number, nameLen: number, extraLen: number): number {
  const size32 = cd.readUInt32LE(at + 24);
  if (size32 !== 0xffffffff) return size32;
  let p = at + 46 + nameLen;
  const end = p + extraLen;
  while (p + 4 <= end) {
    const id = cd.readUInt16LE(p);
    const len = cd.readUInt16LE(p + 2);
    if (id === 1 && len >= 8 && p + 4 + 8 <= end) return Number(cd.readBigUInt64LE(p + 4)); // uncompressed size comes first
    p += 4 + len;
  }
  throw new XlsxArchiveRejected('corrupt');
}

/**
 * Judge an uploaded .xlsx by its central directory. Throws {@link XlsxArchiveRejected} for a bad upload; a missing or
 * unreadable file raises the file system error (an operational fault, not a bad upload).
 */
export async function guardXlsxArchive(file: string, limits: XlsxArchiveLimits = {}): Promise<XlsxArchiveStats> {
  const maxFileBytes = limits.maxFileBytes ?? MAX_XLSX_FILE_BYTES;
  const maxUncompressed = limits.maxUncompressedBytes ?? MAX_XLSX_UNCOMPRESSED_BYTES;
  const maxEntries = limits.maxEntries ?? MAX_XLSX_ENTRIES;
  const fh = await open(file, 'r');
  try {
    const fileBytes = (await fh.stat()).size;
    if (fileBytes > maxFileBytes) throw new XlsxArchiveRejected('too-large');
    if (fileBytes < EOCD_MIN) throw new XlsxArchiveRejected('not-a-zip');
    const dir = await locateDirectory(fh, fileBytes);
    if (dir.entries > maxEntries) throw new XlsxArchiveRejected('too-many-entries');
    if (dir.size > MAX_CENTRAL_DIRECTORY_BYTES) throw new XlsxArchiveRejected('too-large');
    if (dir.offset + dir.size > fileBytes) throw new XlsxArchiveRejected('corrupt');
    const cd = await readAt(fh, dir.offset, dir.size);
    const names = new Set<string>();
    let total = 0;
    let at = 0;
    for (let i = 0; i < dir.entries; i++) {
      if (at + 46 > cd.length || cd.readUInt32LE(at) !== SIG_CENTRAL) throw new XlsxArchiveRejected('corrupt');
      const nameLen = cd.readUInt16LE(at + 28);
      const extraLen = cd.readUInt16LE(at + 30);
      const commentLen = cd.readUInt16LE(at + 32);
      const next = at + 46 + nameLen + extraLen + commentLen;
      if (next > cd.length) throw new XlsxArchiveRejected('corrupt');
      names.add(cd.toString('utf8', at + 46, at + 46 + nameLen));
      total += declaredSize(cd, at, nameLen, extraLen);
      if (total > maxUncompressed) throw new XlsxArchiveRejected('too-large');
      at = next;
    }
    if (at !== cd.length) throw new XlsxArchiveRejected('corrupt');
    if (!REQUIRED_PARTS.every((part) => names.has(part))) throw new XlsxArchiveRejected('not-xlsx');
    return { fileBytes, entries: dir.entries, uncompressedBytes: total };
  } finally {
    await fh.close();
  }
}
