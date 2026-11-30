// The cheap archive check that runs in a request handler before an uploaded Odoo export is stored: it reads only the
// zip central directory, so a zip bomb or a non-xlsx file is rejected without unpacking anything.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  guardXlsxArchive,
  MAX_XLSX_ENTRIES,
  MAX_XLSX_UNCOMPRESSED_BYTES,
  XlsxArchiveRejected,
} from '@/lib/sources/xlsx-archive-guard';
import type { XlsxRejectReason } from '@/lib/sources/xlsx-archive-guard';
import { tempDirFactory, writeExport } from './xlsx-helper';
import { craftZip } from './zip-crafter';

const tmp = tempDirFactory();
const XLSX_PARTS = ['[Content_Types].xml', 'xl/workbook.xml'];

async function reasonOf(file: string, limits?: Parameters<typeof guardXlsxArchive>[1]): Promise<XlsxRejectReason> {
  const err = await guardXlsxArchive(file, limits).then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(XlsxArchiveRejected);
  return (err as XlsxArchiveRejected).reason;
}

describe('guardXlsxArchive', () => {
  it('accepts a real small xlsx and reports what the central directory says', async () => {
    const f = path.join(tmp(), 'real.xlsx');
    await writeExport(f, [{ record_id: 'a', sku: 'LP1' }]);
    const stats = await guardXlsxArchive(f);
    expect(stats.entries).toBeGreaterThanOrEqual(4);
    expect(stats.uncompressedBytes).toBeGreaterThan(0);
    expect(stats.uncompressedBytes).toBeLessThan(MAX_XLSX_UNCOMPRESSED_BYTES);
    expect(stats.fileBytes).toBe(fs.statSync(f).size);
  });

  it('rejects an archive whose entries unpack to more than the cap, without reading any entry data', async () => {
    const f = path.join(tmp(), 'bomb.xlsx');
    fs.writeFileSync(f, craftZip([
      { name: '[Content_Types].xml', declaredSize: 100 },
      { name: 'xl/workbook.xml', declaredSize: 100 },
      { name: 'xl/worksheets/sheet1.xml', declaredSize: 150 * 1024 * 1024 },
      { name: 'xl/sharedStrings.xml', declaredSize: 80 * 1024 * 1024 },
    ]));
    expect(await reasonOf(f)).toBe('too-large');
  });

  it('reads Zip64 sizes and the Zip64 end record, so a 5 GB entry cannot hide behind 0xFFFFFFFF', async () => {
    const f = path.join(tmp(), 'bomb64.xlsx');
    fs.writeFileSync(f, craftZip(
      [{ name: '[Content_Types].xml', declaredSize: 10 }, { name: 'xl/workbook.xml', declaredSize: 10 },
        { name: 'xl/worksheets/sheet1.xml', declaredSize: 5 * 1024 ** 3, zip64: true }],
      { zip64End: true },
    ));
    expect(await reasonOf(f)).toBe('too-large');
    const ok = path.join(tmp(), 'ok64.xlsx');
    fs.writeFileSync(ok, craftZip([{ name: '[Content_Types].xml', declaredSize: 10, zip64: true }, { name: 'xl/workbook.xml', declaredSize: 10 }], { zip64End: true }));
    expect((await guardXlsxArchive(ok)).uncompressedBytes).toBe(20);
  });

  it('rejects an absurd entry count and honours custom limits', async () => {
    const many = path.join(tmp(), 'many.xlsx');
    fs.writeFileSync(many, craftZip([...XLSX_PARTS, ...Array.from({ length: MAX_XLSX_ENTRIES }, (_, i) => `xl/x${i}.xml`)].map((name) => ({ name, declaredSize: 1 }))));
    expect(await reasonOf(many)).toBe('too-many-entries');

    const small = path.join(tmp(), 'small.xlsx');
    fs.writeFileSync(small, craftZip(XLSX_PARTS.map((name) => ({ name, declaredSize: 600 }))));
    expect((await guardXlsxArchive(small)).uncompressedBytes).toBe(1200);
    expect(await reasonOf(small, { maxUncompressedBytes: 1000 })).toBe('too-large');
    expect(await reasonOf(small, { maxEntries: 1 })).toBe('too-many-entries');
    expect(await reasonOf(small, { maxFileBytes: 10 })).toBe('too-large');
  });

  it('rejects files that are not a zip, not an xlsx, or damaged, with a generic message and no path', async () => {
    const dir = tmp();
    const cases: [string, Buffer | string, XlsxRejectReason][] = [
      ['empty.xlsx', '', 'not-a-zip'],
      ['text.xlsx', 'this is not a zip file at all, just text', 'not-a-zip'],
      ['pk-only.xlsx', Buffer.from('PK\u0003\u0004'), 'not-a-zip'],
      ['docx.xlsx', craftZip([{ name: '[Content_Types].xml', declaredSize: 5 }, { name: 'word/document.xml', declaredSize: 5 }]), 'not-xlsx'],
      ['empty-zip.xlsx', craftZip([]), 'not-xlsx'],
      ['truncated.xlsx', craftZip(XLSX_PARTS.map((name) => ({ name, declaredSize: 5 }))).subarray(0, 60), 'not-a-zip'],
      ['bad-offset.xlsx', craftZip(XLSX_PARTS.map((name) => ({ name, declaredSize: 5 })), { badCdOffset: true }), 'corrupt'],
      ['bad-count.xlsx', craftZip(XLSX_PARTS.map((name) => ({ name, declaredSize: 5 })), { entryCountLie: 7 }), 'corrupt'],
    ];
    for (const [name, content, reason] of cases) {
      const f = path.join(dir, name);
      fs.writeFileSync(f, content);
      const err = await guardXlsxArchive(f).catch((e: unknown) => e);
      expect(err, name).toBeInstanceOf(XlsxArchiveRejected);
      expect((err as XlsxArchiveRejected).reason, name).toBe(reason);
      expect((err as Error).message, name).not.toContain(dir);
    }
  });

  it('does not unpack: a 200 MB-declared archive is judged in milliseconds with a tiny heap growth', async () => {
    const f = path.join(tmp(), 'fast.xlsx');
    fs.writeFileSync(f, craftZip([...XLSX_PARTS.map((name) => ({ name, declaredSize: 1 })), { name: 'xl/big.xml', declaredSize: 400 * 1024 * 1024 }]));
    const before = process.memoryUsage().rss;
    const t0 = performance.now();
    await reasonOf(f);
    expect(performance.now() - t0).toBeLessThan(250);
    expect(process.memoryUsage().rss - before).toBeLessThan(30 * 1024 * 1024);
  });

  it('lets a missing file raise the file system error: that is an operational fault, not a bad upload', async () => {
    await expect(guardXlsxArchive(path.join(tmp(), 'nope.xlsx'))).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
