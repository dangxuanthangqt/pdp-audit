// Port of tests/test_odoo.py: the Odoo product.template export loader and the license fields.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { afterEach, expect, it } from 'vitest';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { loadOdooColumns } from '@/lib/rules/rule-sets';
import { portedModule } from '../../helpers/ported-module';
import { withPytestIds } from '../../helpers/pytest-ids';

const T = 'tests/test_odoo.py::';
const COLUMNS = loadOdooColumns();
const odooFile = () => portedModule('lib/sources/odoo-file.ts');

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmpPath = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-odoo-'));
  dirs.push(d);
  return d;
};

type Cell = string | number | boolean | null;
/** _write_export(path, rows, drop_column=None): header = mapped columns, one row per dict (missing = empty). */
async function writeExport(file: string, rows: Record<string, Cell>[], dropColumn?: string): Promise<void> {
  const header = Object.values(COLUMNS).filter((c) => c !== dropColumn);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet');
  ws.addRow(header);
  for (const r of rows) ws.addRow(header.map((col) => r[col] ?? null));
  await wb.xlsx.writeFile(file);
}

/** _row(**kw): kw uses logical names from odoo_columns.yaml. */
const row = (kw: Record<string, Cell>): Record<string, Cell> => Object.fromEntries(Object.entries(kw).map(([k, v]) => [COLUMNS[k]!, v]));

it(`[py:${T}test_continuation_rows_become_components]`, async () => {
  const { XlsxOdooSource } = await odooFile();
  const { isActiveOnline } = await portedModule('lib/sources/odoo-fields.ts');
  const f = path.join(tmpPath(), 'export.xlsx');
  await writeExport(f, [
    row({ record_id: '__export__.1', sku: 'VB16013', product_configuration: 'Lovepop Card Pack', shopify_status: 'Active',
      sales_channels: 'Online Store, Faire', bundle_component_sku: 'LP13685', bundle_component_qty: 1,
      license_name: 'Not Applicable', retail_price: 34.0 }),
    row({ bundle_component_sku: 'LP13686', bundle_component_qty: 1 }),
    row({ bundle_component_sku: 'LP6753', bundle_component_qty: 1 }),
    row({ record_id: '__export__.2', sku: 'LP8524', product_configuration: 'Plushpop Card', shopify_status: 'Active',
      sales_channels: 'Online Store', is_licensed: true, license_name: 'Not Applicable' }),
    row({ record_id: '__export__.3', sku: 'LP8849', product_configuration: 'Plushpop Card', shopify_status: 'Draft',
      sales_channels: 'Online Store', is_licensed: true, license_name: 'Star Wars' }),
  ]);
  const snap = await new XlsxOdooSource({ path: f }).load();
  expect(new Set(snap.products.keys())).toEqual(new Set(['VB16013', 'LP8524', 'LP8849']));
  const pack = snap.products.get('VB16013')!;
  expect(pack.components!.map((c) => c.sku)).toEqual(['LP13685', 'LP13686', 'LP6753']);
  expect(pack.retail_price).toBe(34); // integral float normalized to int
  expect(snap.products.get('LP8524')!.components).toEqual([]);
  expect(isActiveOnline(pack)).toBe(true);
  expect(isActiveOnline(snap.products.get('LP8849')!)).toBe(false);
});

it(`[py:${T}test_missing_column_stops]`, async () => {
  const { XlsxOdooSource, OdooColumnError } = await odooFile();
  const f = path.join(tmpPath(), 'export.xlsx');
  await writeExport(f, [], 'x_taxonomy_license');
  const load = new XlsxOdooSource({ path: f }).load();
  await expect(load).rejects.toBeInstanceOf(OdooColumnError);
  await expect(load).rejects.toThrow(/x_taxonomy_license/);
});

it(`[py:${T}test_newest_export_is_picked]`, async () => {
  const { newestExport } = await odooFile();
  const dir = tmpPath();
  const [old, next] = [path.join(dir, 'a.xlsx'), path.join(dir, 'b.xlsx')];
  await writeExport(old, []);
  await writeExport(next, []);
  const t = Date.now() / 1000;
  fs.utimesSync(old, t - 100, t - 100);
  fs.utimesSync(next, t, t);
  fs.writeFileSync(path.join(dir, '~$b.xlsx'), 'lock file');
  expect(newestExport(dir)).toBe(next);
});

// Vi 2026-11-12: license = x_taxonomy_license; lp_licensed_product is also ticked for royalty partnerships (Plushpop).
it.each(withPytestIds(`${T}test_license_from_taxonomy_only`, [
  [{ is_licensed: true, license_name: 'Not Applicable', license_brand: 'Plushpop' }, null], // Penguin Plushpop
  [{ is_licensed: true, license_name: 'Star Wars' }, 'Star Wars'],
  [{ is_licensed: false, license_name: 'Mickey Mouse' }, 'Mickey Mouse'],
  [{ is_licensed: true, license_name: null, license_property_old: 'Disney' }, null],
  [{ license_name: 'Not Set' }, null],
] as [OdooProduct, string | null][]))('%s', async (_id, p, expected) => {
  const { licenseName, isLicensed } = await portedModule('lib/sources/odoo-fields.ts');
  expect(licenseName(p)).toBe(expected);
  expect(isLicensed(p)).toBe(expected !== null);
});
