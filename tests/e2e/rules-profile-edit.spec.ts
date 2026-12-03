// The profile edit and add pages (rule import and editing, phase 05) on the E2E database, the worker really computing the impact.
// This spec WRITES the rules; every change set it makes is undone through the API in `finally`, so the rules end exactly as they
// began. It sorts after rules-import*.spec.ts (their open-draft counts are taken before it runs) and after rules-browser.spec.ts.
//   1. edit-error-save   a text in a price: the sentence under that box while typing; fixed; review; reason; saved; the History row
//   2. conflict          the rules move under an open form: the banner with the set; Open the new version rebuilds the form;
//                        the same at apply time (the dialog keeps its reason)
//   3. duplicate         ?from=bouquet: no decisions, a code that exists is refused, a free one is added and found in /rules
//   4. delete            a profile with products: the review says how many go to "No reference"; nothing is written
//   5. leave-and-axe     leaving with unsaved edits asks; axe on every state; 375 px with the longest lists and names
//   6. reorder-focus     (read only) Down on a row that came from the server keeps the focus on the moved row, also on a second load

import { expect, test } from './support/e2e-test';
import { changeFromOutside, diffCounts, editPath, openApplyDialog, openEdit, ownNonLicense, PRICE_TOKEN_SENTENCE } from './support/rules-profile-page';
import { changeSets, countOf, currentRulesText, draftStatuses, exportedRules, undoChangeSet } from './support/rules-import-files';
import { awaitImpact, IMPACT_SPEC_TIMEOUT_MS, noSidewaysScroll, seriousViolations, settled } from './support/rules-import-page';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

/** Every change set made since `last`, newest first, undone: whatever failed above, the rules are put back. */
async function putBack(request: Parameters<typeof undoChangeSet>[0], last: number): Promise<void> {
  for (const made of changeSets().filter((c) => c.id > last).reverse()) await undoChangeSet(request, made.id);
}

test('edit-error-save: a text in a price shows its sentence under that box; fixed, reviewed, reasoned, saved and found in the History', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const last = changeSets().at(-1)?.id ?? 0;
  try {
    await openEdit(page, 'bookmark-card');
    const box = ownNonLicense(page);
    await box.fill('abc');

    // After the pause the server's sentence sits under that box (not elsewhere), the box is invalid and described by it.
    await expect(page.getByText(PRICE_TOKEN_SENTENCE)).toBeVisible();
    await expect(page.getByText(PRICE_TOKEN_SENTENCE)).toHaveCount(1);
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    const described = (await box.getAttribute('aria-describedby'))!.split(' ');
    await expect(page.locator(`[id="${described.at(-1)}"]`)).toContainText(PRICE_TOKEN_SENTENCE);
    await expect(page.getByText('Có 1 lỗi cần sửa.', { exact: true })).toBeVisible();

    // "Review the changes" with the error still there writes nothing and takes the focus to the box.
    await page.getByRole('button', { name: 'Xem thay đổi' }).click();
    await expect(box).toBeFocused();
    expect(changeSets().at(-1)?.id ?? 0).toBe(last);

    await box.fill('16');
    await expect(page.getByText(PRICE_TOKEN_SENTENCE)).toHaveCount(0);
    await expect(page.getByText('Chưa thấy lỗi.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Xem thay đổi' }).click();

    await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
    await expect(diffCounts(page)).toHaveText(['0', '1', '0']);
    await awaitImpact(page);

    const dialog = await openApplyDialog(page);
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(dialog.getByText('Cần ghi lý do để áp dụng.')).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Lý do thay đổi' })).toBeFocused();
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: giá Bookmark Card 16');
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();

    await expect(page.getByText('Đã lưu hồ sơ')).toBeVisible();
    const set = changeSets().at(-1)!;
    expect(set).toMatchObject({ source: 'ui', reason: 'e2e: giá Bookmark Card 16' });
    await expect(page.getByText(`Lần thay đổi #${set.id}: 1 đơn vị đổi.`)).toBeVisible();
    await page.getByRole('link', { name: /Xem trong Lịch sử/ }).click();
    await expect(page).toHaveURL(new RegExp(`/rules/history\\?set=${set.id}$`));
    const row = page.locator('#change-sets').getByRole('row', { name: /Sửa tay/ }).filter({ hasText: 'e2e: giá Bookmark Card 16' });
    await expect(row).toBeVisible();
  } finally {
    await putBack(request, last);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('conflict: the rules move under an open form; the banner names the set, Open the new version rebuilds the form; the same at apply time', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const original = ((await exportedRules(request)).units.find((u) => u.unit === 'product-types/loooooong-card')!.value as { group: string }).group;
  try {
    // While typing.
    await openEdit(page, 'bookmark-card');
    const moved = await changeFromOutside(request, 'loooooong-card', 'floral');
    await ownNonLicense(page).fill('17');
    await expect(page.getByText(`Quy tắc vừa đổi bởi bộ #${moved}`)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xem thay đổi' })).toBeDisabled();
    await page.getByRole('button', { name: 'Mở lại bản mới' }).click();
    await expect(page.getByText('Chưa đổi gì.', { exact: true })).toBeVisible();
    await expect(ownNonLicense(page)).toHaveValue('15');
    await expect(page.getByText(/^Quy tắc vừa đổi/)).toHaveCount(0);

    // At apply time: the dialog is open with a reason when the rules move.
    await ownNonLicense(page).fill('18');
    await page.getByRole('button', { name: 'Xem thay đổi' }).click();
    await awaitImpact(page);
    const dialog = await openApplyDialog(page);
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: xung đột lúc áp dụng');
    const movedAgain = await changeFromOutside(request, 'loooooong-card', 'card');
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(dialog.getByText(`Quy tắc vừa đổi bởi bộ #${movedAgain}`)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Mở lại bản mới' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Mở lại bản mới' }).click();
    await expect(page.getByText('Chưa đổi gì.', { exact: true })).toBeVisible();
    await expect(ownNonLicense(page)).toHaveValue('15');
    expect(changeSets().filter((c) => c.source === 'ui' && c.reason?.startsWith('e2e: xung đột'))).toEqual([]);
  } finally {
    // A change set cannot be undone once a later one touched the same profile, so "someone else" puts the group back by changing it back.
    if ((await currentRulesText(request)) !== before) await changeFromOutside(request, 'loooooong-card', original);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('duplicate: copies the values (the form shows no decision box); a code that exists is refused; a free one is added and found in /rules', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const last = changeSets().at(-1)?.id ?? 0;
  try {
    await page.goto('/rules/product-types/new?from=bouquet');
    await expect(page.getByText(/^Đang nhân bản từ Bouquet\./)).toBeVisible();
    const configuration = page.getByLabel(/^Cấu hình/);
    await expect(configuration).toHaveValue('');
    await expect(page.getByText(/Vi · 20/)).toHaveCount(0);
    await expect(page.getByText('Chưa ghi ai quyết định.')).toHaveCount(0); // no form shows a decision box (plan 261202-2229 phase 05)
    await expect(page.getByLabel(/^Nhóm/)).toHaveValue('floral');

    await configuration.fill('Bouquet');
    await expect(page.getByText(/^Đã có hồ sơ dùng mã bouquet\./)).toBeVisible();
    await expect(page.getByRole('link', { name: /Mở hồ sơ đó/ })).toHaveAttribute('href', '/rules/product-types/bouquet/edit');
    await expect(page.getByRole('button', { name: 'Xem thay đổi' })).toBeDisabled();

    await configuration.fill('E2E Bouquet Copy');
    await expect(page.getByText('Mã trong đường dẫn: e2e-bouquet-copy')).toBeVisible();
    await expect(page.getByText(/^(Chưa thấy lỗi\.|\d+ cảnh báo, không chặn lưu\.)$/)).toBeVisible();
    await page.getByRole('button', { name: 'Xem thay đổi' }).click();

    await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
    await expect(diffCounts(page)).toHaveText(['1', '0', '0']);
    await awaitImpact(page);
    const dialog = await openApplyDialog(page);
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: nhân bản Bouquet');
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Đã thêm hồ sơ')).toBeVisible();
    await page.getByRole('link', { name: /Về danh sách hồ sơ/ }).click();
    await expect(page).toHaveURL(/\/rules#e2e-bouquet-copy$/);
    await expect(page.locator('tbody#e2e-bouquet-copy')).toBeAttached();
  } finally {
    await putBack(request, last);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('delete: the review of a profile with products says how many go to "No reference"; going back writes nothing', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const sets = countOf('rule_change_sets');
  await openEdit(page, 'lovepop-card');
  await page.getByRole('button', { name: 'Xóa hồ sơ' }).click();

  await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
  await expect(diffCounts(page)).toHaveText(['0', '0', '1']);
  await awaitImpact(page);
  await expect(page.getByRole('region', { name: 'Mục kiểm đổi kết quả' }).getByText('Thiếu tham chiếu').first()).toBeVisible();
  const dialog = await openApplyDialog(page);
  await expect(dialog.getByText('Hồ sơ này sẽ bị xóa')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Áp dụng và xóa 1 hồ sơ' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Quay lại sửa' }).click();
  await expect(page.getByLabel(/^Cấu hình/)).toBeVisible();
  await expect(page.getByLabel(/^Cấu hình/)).toHaveValue('Lovepop Card');
  expect(draftStatuses().at(-1)).toMatchObject({ status: 'discarded', kind: 'ui' });
  expect(countOf('rule_change_sets')).toBe(sets);
  expect(await currentRulesText(request)).toBe(before);
});

test('leave-and-axe: leaving with unsaved edits asks; axe finds nothing serious on any state; nothing scrolls sideways at 375 px', async ({ page, request }) => {
  const sets = countOf('rule_change_sets');
  const before = await currentRulesText(request);
  await openEdit(page, 'bookmark-card');

  // Axe: the start, with an error, in the review.
  await settled(page);
  expect(await seriousViolations(page), 'edit, start').toEqual([]);
  await ownNonLicense(page).fill('abc');
  await expect(page.getByText(PRICE_TOKEN_SENTENCE)).toBeVisible();
  expect(await seriousViolations(page), 'edit, with an error').toEqual([]);
  await ownNonLicense(page).fill('16');
  await expect(page.getByText('Chưa thấy lỗi.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Xem thay đổi' }).click();
  await awaitImpact(page);
  await settled(page);
  expect(await seriousViolations(page), 'edit, review').toEqual([]);
  const dialog = await openApplyDialog(page);
  await settled(page);
  expect(await seriousViolations(page), 'edit, apply dialog').toEqual([]);
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await page.getByRole('button', { name: 'Quay lại sửa' }).click();

  // Leaving: a link of the page (the trail) asks; Cancel stays; Leave goes.
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Quy tắc' }).click();
  const leave = page.getByRole('dialog', { name: 'Rời trang này?' });
  await expect(leave).toBeVisible();
  await leave.getByRole('button', { name: 'Hủy' }).click();
  await expect(page).toHaveURL(new RegExp(`${editPath('bookmark-card')}$`));
  await expect(ownNonLicense(page)).toHaveValue('16');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Quy tắc' }).click();
  await page.getByRole('dialog', { name: 'Rời trang này?' }).getByRole('button', { name: 'Rời đi' }).click();
  await expect(page).toHaveURL(/\/rules$/);

  // The add page.
  await page.goto('/rules/product-types/new');
  await expect(page.getByText('Nhập tên cấu hình thì mới kiểm được.')).toBeVisible();
  await settled(page);
  expect(await seriousViolations(page), 'new').toEqual([]);

  // 375 px: the longest list (14 bundles) and the longest names; no sideways scroll, no serious violation.
  await page.setViewportSize({ width: 375, height: 800 });
  for (const slug of ['bouquet-and-card-bundle', 'loooooong-and-sentiment-card', 'bouquet']) {
    await openEdit(page, slug);
    await settled(page);
    expect(await noSidewaysScroll(page), `${slug} scrolls sideways at 375 px`).toBe(true);
    expect(await seriousViolations(page), `${slug} at 375 px`).toEqual([]);
  }
  await page.goto('/rules/product-types/new?from=bouquet-and-card-bundle');
  await expect(page.getByText(/^Đang nhân bản từ/)).toBeVisible();
  expect(await noSidewaysScroll(page), 'the copy of the bundle profile scrolls sideways at 375 px').toBe(true);

  expect(countOf('rule_change_sets')).toBe(sets);
  expect(await currentRulesText(request)).toBe(before);
});

test('reorder-focus: Down on a row that came with the page keeps the focus on the moved row (a second load too: row ids must not depend on the server\'s history)', async ({ page }) => {
  const down = (n: number) => page.getByRole('button', { name: `Chuyển dòng ${n} của Bundle thiệp + hoa xuống` });
  for (const load of [1, 2, 3]) {
    await openEdit(page, 'bouquet-and-card-bundle');
    const names = page.getByRole('list', { name: 'Bundle thiệp + hoa' }).getByLabel(/^Tên/);
    const ids = await page.getByRole('list', { name: 'Bundle thiệp + hoa' }).locator('> li').evaluateAll((els) => els.map((e) => e.getAttribute('data-rid')));
    expect(ids.slice(0, 3), `load ${load}: rows that come with the page are numbered by position, the same in the server's HTML and in the browser`).toEqual(['i0', 'i1', 'i2']);
    const first = await names.nth(0).inputValue();
    const second = await names.nth(1).inputValue();
    await down(1).click();
    await expect(names.nth(1), `load ${load}: the first row moved to position 2`).toHaveValue(first);
    await expect(names.nth(0)).toHaveValue(second);
    await expect(down(2), `load ${load}: the focus stays on the pressed button, now of row 2`).toBeFocused();
    await down(2).click();
    await expect(down(3)).toBeFocused();
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Quy tắc' }).click();
    await page.getByRole('dialog', { name: 'Rời trang này?' }).getByRole('button', { name: 'Rời đi' }).click();
    await expect(page).toHaveURL(/\/rules$/);
  }
});
