// Odoo loader paths the ported pytest suite does not reach: cleaning, Python types, warnings, unreadable files.
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { applyPyTypes } from '@/lib/py-compat/py-types';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { OdooColumnError, OdooFileMissing, OdooFileUnreadable } from '@/lib/sources/odoo-source';
import { newestExport, XlsxOdooSource } from '@/lib/sources/odoo-file';
import { XlsxArchiveRejected } from '@/lib/sources/xlsx-archive-guard';
import { COLUMNS, tempDirFactory, writeExport } from './xlsx-helper';
import { craftZip } from './zip-crafter';

const tmp = tempDirFactory();

it('cleans cells like Python: strip, blank = null, integral float = int, dates as isoformat, bool kept', async () => {
  const f = path.join(tmp(), 'e.xlsx');
  await writeExport(f, [{
    record_id: '  r1 ', sku: ' LP1 ', product_type: '   ', retail_price: 19.0, compare_at_price: 8.75, original_msrp: 0,
    unit_count: 2, is_licensed: true, launch_date: new Date(Date.UTC(2026, 0, 29, 14, 21, 39)),
    description_html: { richText: [{ text: 'Cover: ' }, { text: 'Hi' }] }, tags: { formula: 'A1', result: 'x, y' },
    bundle_component_sku: 123, bundle_component_qty: 1.5,
  }]);
  const snap = await new XlsxOdooSource({ path: f }).load();
  const p = snap.products.get('LP1')!;
  expect(p).toMatchObject({ record_id: 'r1', sku: 'LP1', product_type: null, retail_price: 19, compare_at_price: 8.75, original_msrp: 0,
    unit_count: 2, is_licensed: true, launch_date: '2026-01-29T14:21:39', description_html: 'Cover: Hi', tags: 'x, y' });
  expect(p.components).toEqual([{ sku: '123', qty: 1.5 }]);
  const types = snap.pythonTypes!.get('LP1')!;
  expect(types).toMatchObject({ retail_price: 'int', compare_at_price: 'float', original_msrp: 'int', is_licensed: 'bool',
    product_type: 'None', sku: 'str', launch_date: 'str', 'components[0].sku': 'str', 'components[0].qty': 'float' });
  // the types let the fingerprint code write floats Python-style
  expect(pyJsonDumps(applyPyTypes({ a: p.compare_at_price, b: p.retail_price }, { a: 'float', b: 'int' }))).toBe('{"a": 8.75, "b": 19}');
});

it('warns for a product without SKU and a duplicate SKU, and attaches continuation rows like Python', async () => {
  const f = path.join(tmp(), 'e.xlsx');
  await writeExport(f, [
    { sku: 'ORPHAN', bundle_component_sku: 'X' }, // continuation row before any product: skipped
    { record_id: 'a', front_end_name: 'No sku' },
    { bundle_component_sku: 'LOST', bundle_component_qty: 1 }, // belongs to the skipped product
    { record_id: 'b', sku: 'LP1', front_end_name: 'first' },
    { bundle_component_sku: 'C1', bundle_component_qty: 2 },
    { record_id: 'c', sku: 'LP1', front_end_name: 'second' }, // duplicate: first kept
    { bundle_component_sku: 'C2', bundle_component_qty: 1 }, // lands on the duplicate, which is dropped
  ]);
  const snap = await new XlsxOdooSource({ path: f }).load();
  expect(snap.warnings).toEqual(['Product without SKU skipped: id=a', 'Duplicate SKU LP1: kept the first row']);
  expect([...snap.products.keys()]).toEqual(['LP1']);
  expect(snap.products.get('LP1')).toMatchObject({ front_end_name: 'first', components: [{ sku: 'C1', qty: 2 }] });
});

it('names every missing column with its logical field and the file', async () => {
  const f = path.join(tmp(), 'missing.xlsx');
  await writeExport(f, [], { drop: ['license_name', 'unit_count'] });
  const load = new XlsxOdooSource({ path: f }).load();
  await expect(load).rejects.toBeInstanceOf(OdooColumnError);
  await expect(load).rejects.toThrow('lp_unit_sku (for unit_count), x_taxonomy_license (for license_name). File: missing.xlsx. Check the Odoo columns on the Rules page (Shared settings, /rules/shared#shared-odoo-columns).');
});

it('header cells are matched after strip', async () => {
  const f = path.join(tmp(), 'e.xlsx');
  await writeExport(f, [{ record_id: 'a', sku: 'S' }], { header: Object.values(COLUMNS).map((c) => ` ${c} `) });
  expect([...(await new XlsxOdooSource({ path: f }).load()).products.keys()]).toEqual(['S']);
});

it('a non-zip is XlsxArchiveRejected, a zip the reader cannot open OdooFileUnreadable, a missing folder OdooFileMissing', async () => {
  const dir = tmp();
  const bad = path.join(dir, 'bad.xlsx');
  fs.writeFileSync(bad, 'not a zip');
  await expect(new XlsxOdooSource({ path: bad }).load()).rejects.toBeInstanceOf(XlsxArchiveRejected);
  const hollow = path.join(dir, 'hollow.xlsx'); // right part names, no data behind them: passes the guard, fails the reader
  fs.writeFileSync(hollow, craftZip([{ name: '[Content_Types].xml', declaredSize: 5 }, { name: 'xl/workbook.xml', declaredSize: 5 }]));
  await expect(new XlsxOdooSource({ path: hollow }).load()).rejects.toBeInstanceOf(OdooFileUnreadable);
  expect(() => newestExport(path.join(dir, 'nope'))).toThrow(OdooFileMissing);
  const empty = fs.mkdtempSync(path.join(dir, 'empty-'));
  expect(() => newestExport(empty)).toThrow(/No Odoo export \(\.xlsx\) found in/);
});

it('describe() gives the file name and a naive local ISO date without loading', async () => {
  const f = path.join(tmp(), 'Product_product.template_2026-11-11.xlsx');
  await writeExport(f, []);
  const [name, date] = new XlsxOdooSource({ path: f }).describe();
  expect(name).toBe('Product_product.template_2026-11-11.xlsx');
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
});
