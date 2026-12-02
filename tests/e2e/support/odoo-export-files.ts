// Odoo exports for the upload spec, written with exceljs (`*.xlsx` is git-ignored, so none is committed), and a save /
// restore of the loaded Odoo data: an accepted upload replaces every Odoo product, which the other specs rely on.

import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { runInfo } from './run-info';
import { PROJECT_ROOT } from './seed-run-directory';
import { withTestDb } from './test-database';

/** Logical field -> export column, as the app maps them: the unit shared/odoo-columns of the rules seed (rules/rules-seed.json). */
const COLUMNS: Record<string, string> = (() => {
  const seed = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'rules', 'rules-seed.json'), 'utf8')) as { units: { unit: string; value: unknown }[] };
  const unit = seed.units.find((u) => u.unit === 'shared/odoo-columns')!.value as { columns: { field: string; header: string }[] };
  return Object.fromEntries(unit.columns.map((c) => [c.field, c.header]));
})();

const PRODUCTS = [
  { record_id: 9_000_001, sku: 'E2E-ODOO-1', front_end_name: 'E2E Pop-Up Card One', product_configuration: 'Lovepop Card', retail_price: 13 },
  { record_id: 9_000_002, sku: 'E2E-ODOO-2', front_end_name: 'E2E Pop-Up Card Two', product_configuration: 'Lovepop Card', retail_price: 13 },
  { record_id: 9_000_003, sku: 'E2E-ODOO-3', front_end_name: 'E2E Pop-Up Card Three', product_configuration: 'Lovepop Card', retail_price: 15 },
].map((p) => ({ ...p, shopify_status: 'Active', sales_channels: 'Online Store, Point of Sale' }));

/** A small export the validator accepts (every mapped column, unique SKUs, Active on the Online Store). */
export async function writeOdooExport(file: string, opts: { dropColumn?: string } = {}): Promise<void> {
  const fields = Object.keys(COLUMNS).filter((k) => k !== opts.dropColumn);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.addRow(fields.map((k) => COLUMNS[k]));
  for (const p of PRODUCTS) ws.addRow(fields.map((k) => (p as Record<string, unknown>)[k] ?? null));
  await wb.xlsx.writeFile(file);
}

export const ODOO_EXPORT_PRODUCTS = PRODUCTS.length;

const META_KEYS = ['odoo_source', 'odoo_source_date', 'odoo_loaded_at', 'odoo_warnings'];

/** Copy the loaded Odoo data aside, inside the test database. */
export function saveOdooData(): void {
  withTestDb((db) => {
    db.exec('DROP TABLE IF EXISTS e2e_saved_odoo_products; CREATE TABLE e2e_saved_odoo_products AS SELECT * FROM odoo_products ORDER BY rowid;');
    db.exec(`DROP TABLE IF EXISTS e2e_saved_meta; CREATE TABLE e2e_saved_meta AS SELECT * FROM meta WHERE key IN (${META_KEYS.map((k) => `'${k}'`).join(',')});`);
  });
}

/**
 * Put the saved Odoo data back and delete the uploaded files: with no upload left on disk the app keeps using the Odoo
 * rows in the database (lib/scan/odoo-sources.ts), so later scans see the golden Odoo data again.
 */
export function restoreOdooData(): void {
  withTestDb((db) => db.transaction(() => {
    db.exec('DELETE FROM odoo_products; INSERT INTO odoo_products SELECT * FROM e2e_saved_odoo_products ORDER BY rowid;');
    db.exec(`DELETE FROM meta WHERE key IN (${META_KEYS.map((k) => `'${k}'`).join(',')}); INSERT INTO meta SELECT * FROM e2e_saved_meta;`);
    db.exec('DROP TABLE e2e_saved_odoo_products; DROP TABLE e2e_saved_meta;');
  })());
  fs.rmSync(path.join(runInfo().dataDir, 'odoo', 'uploads'), { recursive: true, force: true });
}
