// The edit pages of the shared settings (rule import and editing, phase 06) on the E2E database, the worker really computing the
// impact. This spec WRITES the rules; whatever it writes is put back in `finally` (undo through the API, or "someone else" writing the
// old value back when a later change set touched the same group), so the rules end exactly as they began. It sorts after
// rules-profile-edit.spec.ts (their open-draft counts are taken before it runs), and odoo-upload.spec.ts runs before it: scenario 2
// repeats an upload itself after changing a column.
//   1. thresholds   a number typed as text: the sentence under that box; fixed; review; no note; reason; saved; the History row
//   2. odoo         the banner; no Delete on record_id; one header for two fields blocks; a note changed, reviewed (banner and note
//                   stay), applied; a valid Odoo file still loads; put back
//   3. pattern-set  deleting the set profiles use: errors in the profiles with chips to them; nothing is written
//   4. reorder      Down on a trademark: the focus stays on the button; the review shows the list changed; nothing is written
// (5. conflict, leaving, axe, search and 375 px: rules-shared-edit-long-forms.spec.ts)

import fs from 'node:fs';
import { expect, test } from './support/e2e-test';
import { JOB_TIMEOUT_MS } from './support/job-panel';
import { ODOO_EXPORT_PRODUCTS, restoreOdooData, saveOdooData, writeOdooExport } from './support/odoo-export-files';
import { changeSets, countOf, currentRulesText, undoChangeSet } from './support/rules-import-files';
import { awaitImpact, IMPACT_SPEC_TIMEOUT_MS } from './support/rules-import-page';
import { diffCounts, openApplyDialog } from './support/rules-profile-page';
import { openSharedEdit, rowWithCode } from './support/rules-shared-page';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

/** Every change set made since `last`, newest first, undone: whatever failed above, the rules are put back. */
async function putBack(request: Parameters<typeof undoChangeSet>[0], last: number): Promise<void> {
  for (const made of changeSets().filter((c) => c.id > last).reverse()) await undoChangeSet(request, made.id);
}

const reviewButton = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Xem thay đổi' });

test('thresholds: a number typed as text shows its sentence under that box; fixed, reviewed, reasoned, saved and found in the History', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const last = changeSets().at(-1)?.id ?? 0;
  try {
    await openSharedEdit(page, 'thresholds');
    const box = page.getByLabel(/^SKU cũ tối đa/);
    await expect(box).toHaveValue('5000');
    await box.fill('abc');
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Có 1 lỗi cần sửa.', { exact: true })).toBeVisible();
    const described = (await box.getAttribute('aria-describedby'))!.split(' ');
    await expect(page.locator(`[id="${described.at(-1)}"]`)).toBeVisible();

    // Review with the error still there writes nothing and takes the focus to the box.
    await reviewButton(page).click();
    await expect(box).toBeFocused();
    expect(changeSets().at(-1)?.id ?? 0).toBe(last);

    await box.fill('5001');
    await expect(box).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Chưa thấy lỗi.', { exact: true })).toBeVisible();
    await reviewButton(page).click();
    await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
    await expect(diffCounts(page)).toHaveText(['0', '1', '0']);
    await expect(page.getByText(/không nằm trong các phép kiểm/)).toHaveCount(0);
    await awaitImpact(page);

    const dialog = await openApplyDialog(page);
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(dialog.getByText('Cần ghi lý do để áp dụng.')).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: ngưỡng SKU cũ 5001');
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();

    await expect(page.getByText('Đã lưu cấu hình')).toBeVisible();
    const set = changeSets().at(-1)!;
    expect(set).toMatchObject({ source: 'ui', reason: 'e2e: ngưỡng SKU cũ 5001' });
    await expect(page.getByText(`Lần thay đổi #${set.id}: 1 đơn vị đổi.`)).toBeVisible();
    await expect(page.getByRole('link', { name: /Xem trong Lịch sử/ })).toHaveAttribute('href', `/rules/history?set=${set.id}`);

    // Edit again opens the form made from the new rules (the version moved, so the page is made again).
    await page.getByRole('link', { name: /Sửa tiếp/ }).click();
    await expect(page.getByRole('form', { name: 'Biểu mẫu cấu hình chung' })).toBeVisible();
    await expect(page.getByLabel(/^SKU cũ tối đa/)).toHaveValue('5001');
    await expect(page.getByText('Chưa đổi gì.', { exact: true })).toBeVisible();

    await page.goto(`/rules/history?set=${set.id}`);
    await expect(page.locator('#change-sets').getByRole('row', { name: /Sửa tay/ }).filter({ hasText: 'e2e: ngưỡng SKU cũ 5001' })).toBeVisible();
  } finally {
    await putBack(request, last);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('odoo: a banner that stays; record_id cannot be deleted; one header for two fields blocks; a note changed and applied; a valid Odoo file still loads', async ({ page, request }, testInfo) => {
  const before = await currentRulesText(request);
  const last = changeSets().at(-1)?.id ?? 0;
  const validFile = testInfo.outputPath('e2e-odoo-after-columns_2026-11-30.xlsx');
  await writeOdooExport(validFile);
  saveOdooData();
  try {
    await openSharedEdit(page, 'odoo-columns');
    const banner = page.getByRole('alert').filter({ hasText: 'Đổi cột ảnh hưởng lần nạp Odoo kế tiếp' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('button')).toHaveCount(0);
    await expect(rowWithCode(page, 'record_id').getByText('Bắt buộc', { exact: true })).toBeVisible();
    await expect(rowWithCode(page, 'record_id').getByRole('button', { name: /^Xóa dòng/ })).toHaveCount(0);
    await expect(rowWithCode(page, 'tags').getByRole('button', { name: /^Xóa dòng/ })).toBeVisible();
    await expect(page.getByLabel('Trường chưa có cột')).toHaveCount(0);

    // One header for two fields: blocked, under the box of the later one; nothing is written.
    const tags = rowWithCode(page, 'tags');
    const header = tags.getByLabel(/^Tên cột trong file Odoo/);
    const original = await header.inputValue();
    await header.fill(await rowWithCode(page, 'sku').getByLabel(/^Tên cột trong file Odoo/).inputValue());
    await expect(header).toHaveAttribute('aria-invalid', 'true');
    await expect(tags.getByText('Hai trường Odoo cùng đọc một tiêu đề cột.')).toBeVisible();
    await expect(rowWithCode(page, 'sku').getByLabel(/^Tên cột trong file Odoo/)).not.toHaveAttribute('aria-invalid', 'true');
    await reviewButton(page).click();
    await expect(header).toBeFocused();
    expect(changeSets().at(-1)?.id ?? 0).toBe(last);

    // A note changed (the header the Excel file has stays): reviewed with the banner and the note about the number, applied.
    await header.fill(original);
    await tags.getByLabel('Ghi chú', { exact: true }).first().fill('e2e: ghi chú mới');
    await expect(page.getByText('Chưa thấy lỗi.', { exact: true })).toBeVisible();
    await reviewButton(page).click();
    await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
    await expect(banner).toBeVisible();
    await expect(page.getByText(/Nhóm này không nằm trong các phép kiểm, nên 0 không có nghĩa là không ảnh hưởng gì\./)).toBeVisible();
    await awaitImpact(page);
    const dialog = await openApplyDialog(page);
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: ghi chú cột tags');
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Đã lưu cấu hình')).toBeVisible();
    expect(changeSets().at(-1)).toMatchObject({ source: 'ui', reason: 'e2e: ghi chú cột tags' });

    // The columns the load reads are in the database: a valid export still loads.
    await page.goto('/sources');
    const section = page.getByRole('region', { name: 'File Odoo' });
    await section.getByLabel('File Odoo .xlsx').setInputFiles(validFile);
    await section.getByRole('button', { name: 'Tải lên và kiểm tra' }).click();
    await expect(section.getByRole('status')).toHaveText(/^Hoàn tất/, { timeout: JOB_TIMEOUT_MS });
    await expect(section).toContainText(`${ODOO_EXPORT_PRODUCTS} products`);
  } finally {
    restoreOdooData();
    fs.rmSync(validFile, { force: true });
    await putBack(request, last);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('pattern-set: deleting the set profiles use shows their errors with a chip to each, and writes nothing', async ({ page, request }) => {
  const sets = countOf('rule_change_sets');
  const before = await currentRulesText(request);
  await openSharedEdit(page, 'naming');
  const set = rowWithCode(page, 'pack');
  await expect(set.getByText('Không đổi được tên của bộ đã có.')).toBeVisible();
  await set.getByRole('button', { name: /^Xóa dòng \d+ của Bộ mẫu$/ }).click();

  // The status line counts the errors of the new answer (before it the block may still hold the old answer's one warning).
  await expect(page.getByText(/^Có \d+ lỗi cần sửa\.$/)).toBeVisible();
  const related = page.getByRole('region', { name: 'Liên quan tới hồ sơ khác' });
  await expect(related).toBeVisible();
  const chips = related.getByRole('link', { name: /Mở/ });
  expect(await chips.count()).toBeGreaterThanOrEqual(9);
  expect(await chips.evaluateAll((links) => links.every((a) => /^\/rules#[a-z0-9-]+$/.test(a.getAttribute('href') ?? '') && a.getAttribute('target') === '_blank'))).toBe(true);

  await reviewButton(page).click();
  await expect(page.getByText(/^Có \d+ lỗi\. Đã chuyển tới/)).toBeAttached();
  await expect(related.locator('ul[data-orphan-anchor]'), 'the focus is on the block that lists the errors, as the announcement says').toBeFocused();
  await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toHaveCount(0);
  expect(countOf('rule_change_sets')).toBe(sets);

  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Quy tắc' }).click();
  await page.getByRole('dialog', { name: 'Rời trang này?' }).getByRole('button', { name: 'Rời đi' }).click();
  await expect(page).toHaveURL(/\/rules$/);
  expect(await currentRulesText(request)).toBe(before);
});

test('reorder: Down on a trademark keeps the focus on the button; the review shows the list changed; nothing is written', async ({ page, request }) => {
  const sets = countOf('rule_change_sets');
  const before = await currentRulesText(request);
  await openSharedEdit(page, 'naming');
  const words = page.getByRole('list', { name: 'Nhãn hiệu' }).getByLabel(/^Từ\s*\(bắt buộc\)/);
  const [first, second] = [await words.nth(0).inputValue(), await words.nth(1).inputValue()];
  const down = (n: number) => page.getByRole('button', { name: `Chuyển dòng ${n} của Nhãn hiệu xuống` });
  await down(1).click();
  await expect(words.nth(0)).toHaveValue(second);
  await expect(words.nth(1)).toHaveValue(first);
  await expect(down(2), 'the focus stays on the button just pressed').toBeFocused();

  await expect(page.getByText(/^(Chưa thấy lỗi\.|\d+ cảnh báo, không chặn lưu\.)$/)).toBeVisible();
  await reviewButton(page).click();
  await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
  await expect(diffCounts(page)).toHaveText(['0', '1', '0']);
  const changed = page.getByRole('list', { name: 'Các đơn vị thay đổi' });
  await changed.getByText('shared/naming', { exact: true }).click();
  await expect(changed).toContainText('trademarks');
  await page.getByRole('button', { name: 'Quay lại sửa' }).click();
  await expect(down(2)).toBeVisible();
  await expect(words.nth(0)).toHaveValue(second);
  expect(countOf('rule_change_sets')).toBe(sets);
  expect(await currentRulesText(request)).toBe(before);
});
