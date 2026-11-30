import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { OdooFileUnreadable } from '@/lib/sources/odoo-source';
import { validateOdooFile } from '@/lib/sources/odoo-validate';
import { tempDirFactory, writeExport } from './xlsx-helper';
import { craftZip } from './zip-crafter';

const tmp = tempDirFactory();
const active = { shopify_status: 'Active', sales_channels: 'Online Store, Faire' };

it('accepts a good export and reports counts, warnings and the date from the file name', async () => {
  const f = path.join(tmp(), 'stored-123.xlsx');
  await writeExport(f, [
    { record_id: 'a', sku: 'LP1', ...active },
    { record_id: 'b', sku: 'LP2', shopify_status: 'Draft', sales_channels: 'Online Store' },
    { record_id: 'c', sku: 'LP1', ...active },
  ]);
  const v = await validateOdooFile(f, { originalName: 'Product_product.template_2026-11-11.xlsx' });
  expect(v).toEqual({ status: 'valid', exportDate: '2026-11-11', rowCount: 2, activeOnlineCount: 1,
    warnings: ['Duplicate SKU LP1: kept the first row'], errors: [] });
});

it('falls back to the file date when the name has none', async () => {
  const f = path.join(tmp(), 'export.xlsx');
  await writeExport(f, [{ record_id: 'a', sku: 'LP1', ...active }]);
  expect((await validateOdooFile(f)).exportDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

it('rejects a missing column, an export without active products and a file that is not an xlsx', async () => {
  const dir = tmp();
  const noCol = path.join(dir, 'a.xlsx');
  await writeExport(noCol, [{ record_id: 'a', sku: 'LP1' }], { drop: ['sku'] });
  const a = await validateOdooFile(noCol);
  expect(a).toMatchObject({ status: 'rejected', rowCount: 0 });
  expect(a.errors[0]).toContain('default_code (for sku)');

  const noActive = path.join(dir, 'b.xlsx');
  await writeExport(noActive, [{ record_id: 'a', sku: 'LP1', shopify_status: 'Draft' }]);
  expect(await validateOdooFile(noActive)).toMatchObject({ status: 'rejected', rowCount: 1, activeOnlineCount: 0 });

  const empty = path.join(dir, 'c.xlsx');
  await writeExport(empty, []);
  expect((await validateOdooFile(empty)).errors).toEqual(['The export has no product with a SKU.']);

  const junk = path.join(dir, 'd.xlsx');
  fs.writeFileSync(junk, 'junk');
  const d = await validateOdooFile(junk);
  expect(d.status).toBe('rejected');
  expect(d.errors).toEqual(['Odoo export rejected: the file is not a zip archive, so it is not an .xlsx workbook.']);
});

it('rejects a zip bomb before unpacking it, and no verdict text carries a path or reader-library text', async () => {
  const dir = tmp();
  const bomb = path.join(dir, 'bomb.xlsx');
  fs.writeFileSync(bomb, craftZip([
    { name: '[Content_Types].xml', declaredSize: 10 },
    { name: 'xl/workbook.xml', declaredSize: 10 },
    { name: 'xl/worksheets/sheet1.xml', declaredSize: 900 * 1024 * 1024 },
  ]));
  const b = await validateOdooFile(bomb);
  expect(b).toMatchObject({ status: 'rejected', rowCount: 0 });
  expect(b.errors).toEqual(['Odoo export rejected: the archive is too large or would unpack to too much data.']);

  const missing = await validateOdooFile(path.join(dir, 'gone.xlsx'));
  expect(missing.errors).toEqual(['Could not read the Odoo export gone.xlsx: the file is not a readable .xlsx workbook.']);
  for (const e of [...b.errors, ...missing.errors]) expect(e).not.toContain(dir);

  const err = new OdooFileUnreadable(path.join(dir, 'x.xlsx'), new Error(`ENOENT: open '${dir}/x.xlsx'`));
  expect(err.message).toBe('Could not read the Odoo export x.xlsx: the file is not a readable .xlsx workbook.');
  expect((err.cause as Error).message).toContain(dir); // the library text is kept for the worker log only
});
