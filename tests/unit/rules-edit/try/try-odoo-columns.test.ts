// "Try" for the Odoo columns: can the header row of the newest export in the upload folder be read with the columns as edited.
// Only the header row is read; nothing is loaded and no path comes from the caller.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { tryOdooColumns } from '@/lib/rules/try/try-odoo-columns';
import { COLUMNS, tempDirFactory, writeExport } from '../../sources-extra/xlsx-helper';

const tmp = tempDirFactory();
const columns = (edit: Record<string, string> = {}) => Object.entries({ ...COLUMNS, ...edit }).map(([field, header]) => ({ field, header }));
const without = (field: string) => columns().filter((c) => c.field !== field);

describe('tryOdooColumns', () => {
  it('no export in the folder: no file, and the required fields are still checked', async () => {
    const dir = tmp();
    expect(await tryOdooColumns(columns(), { directory: dir })).toEqual({ file: null, readable: false, missingRequired: [], notFoundHeaders: [], ok: false });
    expect((await tryOdooColumns(without('record_id'), { directory: path.join(dir, 'nope') })).missingRequired).toEqual(['record_id']);
  });

  it('the columns match the header of the newest export: ok, with the file name and its date', async () => {
    const dir = tmp();
    const file = path.join(dir, 'Product_2026-12-01.xlsx');
    await writeExport(file, [{ record_id: 'a', sku: 'LP1' }]);
    const r = await tryOdooColumns(columns(), { directory: dir });
    expect(r).toMatchObject({ file: { name: 'Product_2026-12-01.xlsx' }, readable: true, missingRequired: [], notFoundHeaders: [], ok: true });
    expect(r.file!.modifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  });

  it('a renamed header is named with its field', async () => {
    const dir = tmp();
    await writeExport(path.join(dir, 'e.xlsx'), []);
    const r = await tryOdooColumns(columns({ sku: 'Internal Reference' }), { directory: dir });
    expect(r.notFoundHeaders).toEqual([{ field: 'sku', header: 'Internal Reference' }]);
    expect(r.ok).toBe(false);
  });

  it('a column with no header typed is not found, even when the file has an empty header cell', async () => {
    const dir = tmp();
    await writeExport(path.join(dir, 'e.xlsx'), [], { header: [...Object.values(COLUMNS), ''] });
    expect((await tryOdooColumns(columns({ sku: '' }), { directory: dir })).notFoundHeaders).toEqual([{ field: 'sku', header: '' }]);
  });

  it('a missing record_id (a column removed) is a required field without a column', async () => {
    const dir = tmp();
    await writeExport(path.join(dir, 'e.xlsx'), []);
    const r = await tryOdooColumns(without('record_id'), { directory: dir });
    expect(r.missingRequired).toEqual(['record_id']);
    expect(r.ok).toBe(false);
  });

  it('only the newest export is read', async () => {
    const dir = tmp();
    const old = path.join(dir, 'old.xlsx');
    const fresh = path.join(dir, 'fresh.xlsx');
    await writeExport(old, [], { header: ['Something else'] });
    await writeExport(fresh, []);
    fs.utimesSync(old, new Date('2026-01-01'), new Date('2026-01-01'));
    expect((await tryOdooColumns(columns(), { directory: dir })).file!.name).toBe('fresh.xlsx');
  });

  it('a file that cannot be read is told as unreadable, not as a missing file', async () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'broken.xlsx'), 'this is not a workbook, only text long enough to be a file');
    expect(await tryOdooColumns(columns(), { directory: dir })).toMatchObject({ file: { name: 'broken.xlsx' }, readable: false, ok: false });
  });
});
