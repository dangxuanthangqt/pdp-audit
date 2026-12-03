// The "New Odoo values" block and the catalog notes (rule import and editing, phase 07) on the E2E database.
// An Odoo export with two values the rules do not know is LOADED IN THIS SPEC (Sources page, as a person does): the license
// "E2E Bluey" and the configuration "E2E Giant Card". The Odoo data, the new-value bookkeeping and every rule change this spec
// makes are put back in `afterAll` / `finally`. It sorts after odoo-upload.spec.ts (which leaves a baseline) but does not need it:
// the first Odoo load baselines the products already there.
//   1. mark-as-seen    "Đã xem" on the license: the box, a note, the value leaves the block, ack_source app + ack_note, no check result moves
//   2. create-profile  "Tạo hồ sơ" on the configuration: pick a template in the box, the add page opens with it filled in and
//                      "Xem thay đổi" open at once, apply, the profile exists and the value left the block
//   3. catalog-note    "Thêm ghi chú" on a catalog card with a decision, still there after a reload, edited, then deleted (no rule change)
//   4. axe-and-375     axe with each box open, on the add page and with the note editor open; nothing scrolls sideways at 375 px

import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './support/e2e-test';
import { ODOO_EXPORT_PRODUCTS, restoreKnownValues, restoreOdooData, saveKnownValues, saveOdooData, uploadOdooExport, writeOdooExport } from './support/odoo-export-files';
import { openApplyDialog } from './support/rules-profile-page';
import { changeSets, currentRulesText, undoChangeSet } from './support/rules-import-files';
import { awaitImpact, IMPACT_SPEC_TIMEOUT_MS, noSidewaysScroll, seriousViolations, settled } from './support/rules-import-page';
import { execute, queryAll, queryOne } from './support/test-database';

test.describe.configure({ mode: 'serial', timeout: IMPACT_SPEC_TIMEOUT_MS });

const LICENSE = 'E2E Bluey';
const CONFIGURATION = 'E2E Giant Card';
let exportFile = '';

test.beforeAll(async ({ browser, baseURL }, testInfo) => {
  exportFile = testInfo.outputPath('e2e-odoo-values_2026-12-01.xlsx');
  await writeOdooExport(exportFile, { extra: [{ license_name: LICENSE, product_configuration: CONFIGURATION }, { product_configuration: CONFIGURATION }] });
  saveOdooData();
  saveKnownValues();
  const page = await browser.newPage({ baseURL });
  try {
    await uploadOdooExport(page, exportFile);
  } finally {
    await page.close();
  }
});

test.afterAll(() => {
  restoreOdooData();
  restoreKnownValues();
  fs.rmSync(exportFile, { force: true });
  expect(queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM odoo_products')?.n).toBeGreaterThan(ODOO_EXPORT_PRODUCTS);
});

const block = (page: Page) => page.locator('#unknown-odoo-values');
const valueRow = (page: Page, value: string) => block(page).getByRole('row').filter({ has: page.getByRole('rowheader', { name: value, exact: true }) });
const knownValue = (field: string, value: string) =>
  queryOne<{ status: string; ack_source: string | null; acknowledged_by: string | null; ack_note: string | null }>(
    'SELECT status, ack_source, acknowledged_by, ack_note FROM odoo_known_values WHERE field = ? AND value = ?', field, value);
const resultsFingerprint = () => ({
  results: queryAll('SELECT status, COUNT(*) AS n FROM check_results GROUP BY status ORDER BY status'),
  odoo: queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM odoo_products')?.n,
});

test('mark-as-seen: the box says what happens, a note is kept; the value leaves the block; no check result moves', async ({ page }) => {
  await page.goto('/rules/history');
  await expect(valueRow(page, LICENSE)).toBeVisible();
  expect(knownValue('license_name', LICENSE)).toMatchObject({ status: 'new', ack_source: null });
  const before = resultsFingerprint();

  await page.getByRole('button', { name: `Đã xem License: ${LICENSE}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Đánh dấu đã xem' });
  await expect(dialog.getByText('Giá trị này sẽ không hiện ở khung này và ở banner Dashboard nữa. Kết quả kiểm tra không đổi.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Đã xem License: ${LICENSE}` })).toBeFocused();
  expect(knownValue('license_name', LICENSE)).toMatchObject({ status: 'new' });

  const rows = block(page).locator('tbody tr');
  const values = await rows.evaluateAll((trs) => trs.map((tr) => tr.querySelector('th')?.textContent ?? ''));
  const next = values[values.indexOf(LICENSE) + 1];
  await page.getByRole('button', { name: `Đã xem License: ${LICENSE}` }).click();
  await dialog.getByRole('textbox', { name: 'Ghi chú (không bắt buộc)' }).fill('e2e: license mới, giá như Disney');
  await dialog.getByRole('button', { name: 'Đánh dấu' }).click();
  await expect(block(page).getByRole('status').first()).toHaveText(`Đã đánh dấu đã xem: ${LICENSE}`);
  await expect(valueRow(page, LICENSE)).toHaveCount(0);
  // Focus: the first action of the row that followed the marked one, else the block's heading (never lost on the page body).
  if (next === undefined) await expect(page.locator('#unknown-odoo-values-title')).toBeFocused();
  else await expect(valueRow(page, next).locator('[data-actions] button, [data-actions] a').first()).toBeFocused();
  expect(knownValue('license_name', LICENSE)).toMatchObject({ status: 'acknowledged', ack_source: 'app', ack_note: 'e2e: license mới, giá như Disney' });
  expect(knownValue('license_name', LICENSE)?.acknowledged_by).toBeTruthy();
  expect(resultsFingerprint()).toEqual(before);

  // A reload: still gone (the page reads the table, not the screen).
  await page.reload();
  await expect(block(page)).toBeVisible();
  await expect(valueRow(page, LICENSE)).toHaveCount(0);
});

test('create-profile: pick a template, the add page opens with the configuration filled in and can be reviewed at once; applied, the value leaves the block', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const last = changeSets().at(-1)?.id ?? 0;
  try {
    await page.goto('/rules/history');
    await expect(valueRow(page, CONFIGURATION)).toBeVisible();
    await page.getByRole('button', { name: `Tạo hồ sơ cho ${CONFIGURATION}` }).click();
    const dialog = page.getByRole('dialog', { name: new RegExp(`^Tạo hồ sơ cho ${CONFIGURATION}`) });
    await expect(dialog.getByRole('link', { name: 'Mở form' })).toHaveAttribute('href', '/rules/product-types/new?configuration=E2E+Giant+Card');
    await dialog.getByRole('combobox', { name: 'Bắt đầu từ' }).click();
    await page.getByRole('combobox', { name: 'Tìm hồ sơ mẫu' }).fill('bouquet');
    await page.getByRole('option', { name: 'Bouquet', exact: true }).click();
    await expect(dialog).toBeVisible(); // choosing did not close the box
    await expect(dialog.getByRole('combobox', { name: 'Bắt đầu từ' })).toHaveText('Bouquet');
    await dialog.getByRole('link', { name: 'Mở form' }).click();

    await expect(page).toHaveURL(/\/rules\/product-types\/new\?from=bouquet&configuration=E2E\+Giant\+Card$/);
    await expect(page.getByText('Hồ sơ mới cho giá trị Odoo')).toBeVisible();
    await expect(page.locator('body')).toContainText('có 2 sản phẩm trong file Odoo đang nạp');
    await expect(page.getByLabel(/^Cấu hình/)).toHaveValue(CONFIGURATION);
    await expect(page.getByText('Mã trong đường dẫn: e2e-giant-card')).toBeVisible();
    await expect(page.getByText(/^(Chưa thấy lỗi\.|\d+ cảnh báo, không chặn lưu\.)$/)).toBeVisible();
    // The point of the baseline: nothing was typed, and the review is open.
    await expect(page.getByRole('button', { name: 'Xem thay đổi' })).toBeEnabled();
    await page.getByRole('button', { name: 'Xem thay đổi' }).click();

    await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
    await awaitImpact(page);
    const apply = await openApplyDialog(page);
    await apply.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: hồ sơ từ giá trị Odoo');
    await apply.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Đã thêm hồ sơ')).toBeVisible();
    expect(changeSets().at(-1)).toMatchObject({ source: 'ui', reason: 'e2e: hồ sơ từ giá trị Odoo' });

    await page.goto('/rules/history');
    await expect(block(page)).toBeVisible();
    await expect(valueRow(page, CONFIGURATION)).toHaveCount(0);
  } finally {
    for (const made of changeSets().filter((c) => c.id > last).reverse()) await undoChangeSet(request, made.id);
  }
  expect(await currentRulesText(request)).toBe(before);
});

const RULE = 'PRICE-REF-PACK';
const noteRow = () => queryOne<{ note: string; decision_json: string | null; updated_by: string }>('SELECT note, decision_json, updated_by FROM rule_catalog_notes WHERE rule_id = ?', RULE);

test('catalog-note: a note with a decision on a rule card is saved, survives a reload, is edited and deleted; no rule change is made', async ({ page }) => {
  const sets = changeSets().length;
  const card = page.locator(`#${RULE}`);
  try {
    await page.goto('/rules/catalog');
    await expect(card.getByText('Chưa có ghi chú.')).toBeVisible();
    await card.getByRole('button', { name: `Thêm ghi chú ${RULE}` }).click();
    const box = card.getByRole('textbox', { name: 'Nội dung ghi chú' });
    await expect(box).toBeFocused();
    await box.fill('e2e: hỏi Vi trước khi đổi\ndòng hai');
    await card.getByText('Quyết định', { exact: true }).click();
    await card.getByLabel('Nguồn').fill('e2e chat');
    await card.getByRole('button', { name: 'Lưu ghi chú' }).click();
    await expect(card.getByRole('alert')).toHaveText('Điền một phần của quyết định thì phải điền cả Người quyết và Nguồn.');
    expect(noteRow()).toBeUndefined();
    await card.getByRole('button', { name: 'Điền: tôi, hôm nay' }).click();
    await card.getByLabel('Nguồn').fill('e2e chat');
    await card.getByRole('button', { name: 'Lưu ghi chú' }).click();

    await expect(card.getByRole('status')).toHaveText('Đã lưu ghi chú.');
    await expect(card.getByText(/^Cập nhật \d{4}-\d{2}-\d{2} bởi /)).toBeVisible();
    await expect(card.getByRole('button', { name: `Sửa ghi chú ${RULE}` })).toBeFocused();
    expect(noteRow()).toMatchObject({ note: 'e2e: hỏi Vi trước khi đổi\ndòng hai' });
    expect(JSON.parse(noteRow()!.decision_json!)).toMatchObject({ source: 'e2e chat' });
    expect(changeSets()).toHaveLength(sets);

    await page.reload();
    await expect(card.getByText('e2e: hỏi Vi trước khi đổi')).toBeVisible();
    await expect(card.getByText(/Quyết định: .* · e2e chat/).first()).toBeVisible();

    await card.getByRole('button', { name: `Sửa ghi chú ${RULE}` }).click();
    await expect(box).toHaveValue('e2e: hỏi Vi trước khi đổi\ndòng hai');
    await box.fill('e2e: đã hỏi Vi, giữ nguyên');
    await card.getByRole('button', { name: 'Lưu ghi chú' }).click();
    await expect(card.getByText('e2e: đã hỏi Vi, giữ nguyên')).toBeVisible();
    expect(noteRow()).toMatchObject({ note: 'e2e: đã hỏi Vi, giữ nguyên' });

    await card.getByRole('button', { name: `Sửa ghi chú ${RULE}` }).click();
    await card.getByRole('button', { name: 'Xóa ghi chú' }).click();
    const ask = page.getByRole('dialog', { name: 'Xóa ghi chú này?' });
    await ask.getByRole('button', { name: 'Hủy' }).click();
    expect(noteRow()).toBeDefined();
    await card.getByRole('button', { name: 'Xóa ghi chú' }).click();
    await ask.getByRole('button', { name: 'Xóa ghi chú' }).click();
    await expect(card.getByText('Chưa có ghi chú.')).toBeVisible();
    await expect(card.getByRole('status')).toHaveText('Đã xóa ghi chú.');
    expect(noteRow()).toBeUndefined();
    expect(changeSets()).toHaveLength(sets);
  } finally {
    execute('DELETE FROM rule_catalog_notes WHERE rule_id = ?', RULE);
  }
});

test('axe-and-375: no serious violation with either box open, on the add page or with the note editor open; nothing scrolls sideways at 375 px', async ({ page }) => {
  await page.goto('/rules/history');
  await expect(valueRow(page, CONFIGURATION)).toBeVisible();
  await settled(page);
  expect(await seriousViolations(page), 'history').toEqual([]);

  await page.getByRole('button', { name: `Đã xem Cấu hình: ${CONFIGURATION}` }).click();
  await settled(page);
  expect(await seriousViolations(page), 'mark-as-seen box').toEqual([]);
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click();

  await page.getByRole('button', { name: `Tạo hồ sơ cho ${CONFIGURATION}` }).click();
  await settled(page);
  expect(await seriousViolations(page), 'create-profile box').toEqual([]);
  await page.getByRole('dialog').getByRole('combobox', { name: 'Bắt đầu từ' }).click();
  await settled(page);
  expect(await seriousViolations(page), 'create-profile box with the list open').toEqual([]);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.goto('/rules/product-types/new?from=bouquet&configuration=E2E+Giant+Card');
  await expect(page.getByText('Hồ sơ mới cho giá trị Odoo')).toBeVisible();
  await settled(page);
  expect(await seriousViolations(page), 'add page from an Odoo value').toEqual([]);

  await page.goto('/rules/catalog');
  await page.locator(`#${RULE}`).getByRole('button', { name: `Thêm ghi chú ${RULE}` }).click();
  await page.locator(`#${RULE}`).getByText('Quyết định', { exact: true }).click();
  await settled(page);
  expect(await seriousViolations(page), 'catalog, note editor open with the decision unfolded').toEqual([]);

  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/rules/history', '/rules/product-types/new?from=bouquet&configuration=E2E+Giant+Card']) {
    await page.goto(path);
    await settled(page);
    expect(await noSidewaysScroll(page), `${path} scrolls sideways at 375 px`).toBe(true);
    expect(await seriousViolations(page), `${path} at 375 px`).toEqual([]);
  }
  await page.goto('/rules/catalog');
  await page.locator(`#${RULE}`).getByRole('button', { name: `Thêm ghi chú ${RULE}` }).click();
  await page.locator(`#${RULE}`).getByText('Quyết định', { exact: true }).click();
  await settled(page);
  expect(await noSidewaysScroll(page), 'the note editor at 375 px').toBe(true);
  expect(await seriousViolations(page), 'the note editor at 375 px').toEqual([]);

  await page.goto('/rules/history');
  await page.getByRole('button', { name: `Tạo hồ sơ cho ${CONFIGURATION}` }).click();
  await settled(page);
  const box = await page.getByRole('dialog').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  expect(await noSidewaysScroll(page), 'the create-profile box at 375 px').toBe(true);
});
