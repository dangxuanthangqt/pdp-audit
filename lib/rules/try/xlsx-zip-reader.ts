// Read single parts of an .xlsx (a zip) without unpacking the rest: find a part in the central directory, then inflate it from its
// start and stop as soon as the caller has what it needs. Memory stays at a few chunks, whatever the size of the workbook.
// Only what an Odoo export uses: stored or deflated parts, no Zip64 (the caller has already run guardXlsxArchive, which bounds
// the archive). Anything else throws, and the caller reports the file as unreadable.

import fs from 'node:fs';
import { open } from 'node:fs/promises';
import { createInflateRaw } from 'node:zlib';

export interface ZipPart {
  method: number;
  compressedSize: number;
  localOffset: number;
}

const SIG_EOCD = 0x06054b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_LOCAL = 0x04034b50;
const EOCD_MIN = 22;
const MAX_COMMENT = 0xffff;
const SATURATED = 0xffffffff;

async function readAt(fh: Awaited<ReturnType<typeof open>>, position: number, length: number): Promise<Buffer> {
  const buf = Buffer.alloc(length);
  const { bytesRead } = await fh.read(buf, 0, length, position);
  if (bytesRead !== length) throw new Error('the zip archive ends too early');
  return buf;
}

/** The parts of the archive by name, from its central directory. */
export async function readZipParts(file: string): Promise<Map<string, ZipPart>> {
  const fh = await open(file, 'r');
  try {
    const size = (await fh.stat()).size;
    const tailLength = Math.min(size, EOCD_MIN + MAX_COMMENT);
    const tail = await readAt(fh, size - tailLength, tailLength);
    let at = tail.length - EOCD_MIN;
    while (at >= 0 && !(tail.readUInt32LE(at) === SIG_EOCD && at + EOCD_MIN + tail.readUInt16LE(at + 20) === tail.length)) at--;
    if (at < 0) throw new Error('no end of central directory');
    const entries = tail.readUInt16LE(at + 10);
    const dirSize = tail.readUInt32LE(at + 12);
    const dirOffset = tail.readUInt32LE(at + 16);
    if (entries === 0xffff || dirSize === SATURATED || dirOffset === SATURATED) throw new Error('Zip64 archives are not read here');
    const dir = await readAt(fh, dirOffset, dirSize);
    const parts = new Map<string, ZipPart>();
    let p = 0;
    for (let i = 0; i < entries; i++) {
      if (p + 46 > dir.length || dir.readUInt32LE(p) !== SIG_CENTRAL) throw new Error('bad central directory');
      const nameLength = dir.readUInt16LE(p + 28);
      const compressedSize = dir.readUInt32LE(p + 20);
      const localOffset = dir.readUInt32LE(p + 42);
      if (compressedSize === SATURATED || localOffset === SATURATED) throw new Error('Zip64 entries are not read here');
      parts.set(dir.toString('utf8', p + 46, p + 46 + nameLength), { method: dir.readUInt16LE(p + 10), compressedSize, localOffset });
      p += 46 + nameLength + dir.readUInt16LE(p + 30) + dir.readUInt16LE(p + 32);
    }
    return parts;
  } finally {
    await fh.close();
  }
}

/**
 * Feed the text of a part to `onText`, chunk by chunk from its start, until it returns true or `maxBytes` of text were read.
 * A part that was cut short by the cap is simply not read further.
 */
export async function readPartText(file: string, part: ZipPart, onText: (chunk: string) => boolean, maxBytes: number): Promise<void> {
  if (part.method !== 0 && part.method !== 8) throw new Error(`unsupported compression method ${part.method}`);
  const fh = await open(file, 'r');
  let dataStart: number;
  try {
    const head = await readAt(fh, part.localOffset, 30);
    if (head.readUInt32LE(0) !== SIG_LOCAL) throw new Error('bad local header');
    dataStart = part.localOffset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
  } finally {
    await fh.close();
  }
  if (part.compressedSize === 0) return;
  const raw = fs.createReadStream(file, { start: dataStart, end: dataStart + part.compressedSize - 1 });
  const stream = part.method === 8 ? raw.pipe(createInflateRaw()) : raw;
  const decoder = new TextDecoder();
  let read = 0;
  try {
    for await (const chunk of stream as AsyncIterable<Buffer>) {
      read += chunk.length;
      if (onText(decoder.decode(chunk, { stream: true })) || read >= maxBytes) return;
    }
  } finally {
    raw.destroy();
    if (stream !== raw) stream.destroy();
  }
}
