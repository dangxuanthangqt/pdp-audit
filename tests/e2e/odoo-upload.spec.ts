// Requirement E2E 6 on the Sources page: a file that is not .xlsx is refused in the browser, an export without a mapped
// column is refused by the validation job (listed "Bị từ chối"), a valid export is accepted and loaded (job done). The
// golden Odoo data is put back afterwards, so the specs that scan keep their Odoo references.

import fs from 'node:fs';
import { expect, test } from './support/e2e-test';
import { JOB_TIMEOUT_MS } from './support/job-panel';
import { ODOO_EXPORT_PRODUCTS, restoreOdooData, saveOdooData, writeOdooExport } from './support/odoo-export-files';
import { queryOne } from './support/test-database';

const uploaded = (page: import('@playwright/test').Page) =>
  page.waitForResponse((r) => new URL(r.url()).pathname === '/api/sources/odoo/upload' && r.request().method() === 'POST');

test('Odoo upload: a non-xlsx file and an export missing a column are refused, a valid export is loaded', async ({ page }, testInfo) => {
  const validFile = testInfo.outputPath('e2e-odoo-export_2026-11-30.xlsx');
  const badFile = testInfo.outputPath('e2e-odoo-no-sku_2026-11-30.xlsx');
  await writeOdooExport(validFile);
  await writeOdooExport(badFile, { dropColumn: 'sku' });
  saveOdooData();
  try {
    await page.goto('/sources');
    const section = page.getByRole('region', { name: 'File Odoo' });
    const fileInput = section.getByLabel('File Odoo .xlsx');
    const uploadButton = section.getByRole('button', { name: 'Tải lên và kiểm tra' });
    const status = section.getByRole('status');
    // An upload history entry (its warnings are nested list items too, without the verdict).
    const history = (verdict: string, name: string) => section.getByRole('listitem').filter({ hasText: verdict }).filter({ hasText: name });

    await fileInput.setInputFiles({ name: 'odoo-export.csv', mimeType: 'text/csv', buffer: Buffer.from('id,default_code\n1,LP1\n') });
    await expect(section.getByRole('alert')).toHaveText('Chỉ nhận file Excel .xlsx (bản xuất từ Odoo).');
    await expect(uploadButton).toBeDisabled();

    await fileInput.setInputFiles(badFile);
    await expect(section.getByRole('alert')).toHaveCount(0);
    let response = uploaded(page);
    await uploadButton.click();
    expect((await response).status()).toBe(202);
    await expect(status).toHaveText(/^Thất bại/, { timeout: JOB_TIMEOUT_MS });
    await expect(section).toContainText('Odoo export rejected: Odoo export is missing mapped column(s): default_code (for sku)');
    await expect(section).toContainText('Check the Odoo columns on the Rules page (Shared settings, /rules/shared#shared-odoo-columns).');
    await expect(history('Bị từ chối', 'e2e-odoo-no-sku_2026-11-30.xlsx')).toBeVisible();

    await fileInput.setInputFiles(validFile);
    response = uploaded(page);
    await uploadButton.click();
    expect((await response).status()).toBe(202);
    await expect(status).toHaveText(/^Hoàn tất/, { timeout: JOB_TIMEOUT_MS });
    await expect(section).toContainText(
      `Odoo export e2e-odoo-export_2026-11-30.xlsx loaded: ${ODOO_EXPORT_PRODUCTS} products (${ODOO_EXPORT_PRODUCTS} active on the Online Store)`);
    await expect(history('Hợp lệ', 'e2e-odoo-export_2026-11-30.xlsx')).toBeVisible();
    expect(queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM odoo_products')?.n).toBe(ODOO_EXPORT_PRODUCTS);
  } finally {
    restoreOdooData();
    fs.rmSync(validFile, { force: true });
    fs.rmSync(badFile, { force: true });
  }
  expect(queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM odoo_products')?.n).toBeGreaterThan(19_000);
});
