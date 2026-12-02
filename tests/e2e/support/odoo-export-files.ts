// Odoo exports for the upload spec, written with exceljs (`*.xlsx` is git-ignored, so none is committed), and a save /
// restore of the loaded Odoo data: an accepted upload replaces every Odoo product, which the other specs rely on.

import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { expect } from './e2e-test';
import { JOB_TIMEOUT_MS } from './job-panel';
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

/**
 * A small export the validator accepts (every mapped column, unique SKUs, Active on the Online Store). `extra` adds products
 * after the three standard ones (each a partial row of logical fields: a license, a configuration the rules do not know…).
 */
export async function writeOdooExport(file: string, opts: { dropColumn?: string; extra?: Record<string, unknown>[] } = {}): Promise<void> {
  const fields = Object.keys(COLUMNS).filter((k) => k !== opts.dropColumn);
  const base = { shopify_status: 'Active', sales_channels: 'Online Store, Point of Sale', product_configuration: 'Lovepop Card', retail_price: 13 };
  const extra = (opts.extra ?? []).map((p, i) => ({ record_id: 9_100_001 + i, sku: `E2E-ODOO-X${i + 1}`, front_end_name: `E2E Extra Card ${i + 1}`, ...base, ...p }));
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.addRow(fields.map((k) => COLUMNS[k]));
  for (const p of [...PRODUCTS, ...extra]) ws.addRow(fields.map((k) => (p as Record<string, unknown>)[k] ?? null));
  await wb.xlsx.writeFile(file);
}

/** Upload an export on the Sources page the way a person does and wait until the load job is done. */
export async function uploadOdooExport(page: Page, file: string): Promise<void> {
  await page.goto('/sources');
  const section = page.getByRole('region', { name: 'File Odoo' });
  await section.getByLabel('File Odoo .xlsx').setInputFiles(file);
  const response = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/sources/odoo/upload' && r.request().method() === 'POST');
  await section.getByRole('button', { name: 'Tải lên và kiểm tra' }).click();
  expect((await response).status()).toBe(202);
  await expect(section.getByRole('status')).toHaveText(/^Hoàn tất/, { timeout: JOB_TIMEOUT_MS });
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

const VALUE_META_KEYS = ['odoo_values_baseline_at', 'odoo_values_for'];

/**
 * Copy the new-value bookkeeping (`odoo_known_values` and its two meta keys) aside: an Odoo load records values there and
 * `restoreOdooData` does not undo that. `restoreKnownValues` puts it back as it was, also when no baseline existed yet.
 */
export function saveKnownValues(): void {
  withTestDb((db) => {
    db.exec('DROP TABLE IF EXISTS e2e_saved_known_values; CREATE TABLE e2e_saved_known_values AS SELECT * FROM odoo_known_values;');
    db.exec(`DROP TABLE IF EXISTS e2e_saved_value_meta; CREATE TABLE e2e_saved_value_meta AS SELECT * FROM meta WHERE key IN (${VALUE_META_KEYS.map((k) => `'${k}'`).join(',')});`);
  });
}

export function restoreKnownValues(): void {
  withTestDb((db) => db.transaction(() => {
    db.exec('DELETE FROM odoo_known_values; INSERT INTO odoo_known_values SELECT * FROM e2e_saved_known_values;');
    db.exec(`DELETE FROM meta WHERE key IN (${VALUE_META_KEYS.map((k) => `'${k}'`).join(',')}); INSERT INTO meta SELECT * FROM e2e_saved_value_meta;`);
    db.exec('DROP TABLE e2e_saved_known_values; DROP TABLE e2e_saved_value_meta;');
  })());
}
