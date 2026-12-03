// Real data, no network: the newest real Odoo export (read only; a copy is what gets uploaded) goes through the Sources page.
// The app must accept it and load every product that has a SKU; the page and the dashboard show the new load. Runs last
// because a load replaces every Odoo product of the copy. A refusal of a real export is a failure, with the app's reason.

import fs from 'node:fs';
import { dashboardReadModel } from '../e2e/support/read-models';
import { queryOne } from '../e2e/support/test-database';
import { expect, test } from './support/real-e2e-test';
import { originalNameOf, realOdooExport, skuRowsInExport } from './support/real-odoo-export-file';

const LOAD_TIMEOUT_MS = 180_000;
const importsCount = () => queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM odoo_imports')!.n;
const productsCount = () => queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM odoo_products')!.n;

test('a real Odoo export is accepted, loaded product by product, and shown on Sources and the dashboard', async ({ page, request }, testInfo) => {
  test.setTimeout(LOAD_TIMEOUT_MS + 120_000);
  const original = realOdooExport();
  test.skip(!original, 'no real Odoo export found (set E2E_REAL_ODOO_XLSX, or keep one in <live data>/odoo/uploads)');
  if (!original) return;

  const name = originalNameOf(original);
  const file = testInfo.outputPath(name);
  fs.copyFileSync(original, file);
  const expectedProducts = await skuRowsInExport(request, file);
  expect(expectedProducts, 'the real export has products with a SKU').toBeGreaterThan(0);
  const importsBefore = importsCount();

  await page.goto('/sources');
  const section = page.getByRole('region', { name: 'File Odoo' });
  await section.getByLabel('File Odoo .xlsx').setInputFiles(file);
  const queued = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/sources/odoo/upload' && r.request().method() === 'POST');
  await section.getByRole('button', { name: 'Tải lên và kiểm tra' }).click();
  expect((await queued).status()).toBe(202);

  const status = section.getByRole('status');
  await expect(status).toHaveText(/^(Hoàn tất|Thất bại)/, { timeout: LOAD_TIMEOUT_MS });
  expect(await status.textContent(), `the app refused the real export: ${(await section.textContent())?.slice(0, 600)}`).toMatch(/^Hoàn tất/);

  expect(importsCount()).toBe(importsBefore + 1);
  const imported = queryOne<{ original_name: string; status: string; row_count: number; loaded_at: string | null }>(
    'SELECT original_name, status, row_count, loaded_at FROM odoo_imports ORDER BY id DESC LIMIT 1')!;
  expect(imported).toMatchObject({ original_name: name, status: 'valid' });
  expect(imported.loaded_at, 'the load finished and was stamped').toBeTruthy();
  expect(productsCount(), 'every export row with a SKU is a product').toBe(expectedProducts);
  expect(imported.row_count).toBe(expectedProducts);

  await expect(section).toContainText(`Odoo export ${name} loaded: ${expectedProducts} products`);
  await expect(section.getByRole('listitem').filter({ hasText: 'Hợp lệ' }).filter({ hasText: name }).first()).toBeVisible();

  const dashboard = await dashboardReadModel();
  expect(dashboard.status.odoo_source, 'the dashboard reads the file just loaded').toContain(name);
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Tuổi dữ liệu' })).toContainText(`Odoo (${dashboard.status.odoo_source}):`);
});
