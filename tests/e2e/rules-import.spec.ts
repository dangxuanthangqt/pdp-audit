// /rules/import (rule import and editing, phase 04) on the E2E database, with the worker really computing the impact. The
// files are built from the app's own export (support/rules-import-files.ts). This spec WRITES the rules (one import, undone
// through the API so the rules end as they began), so its name sorts after rules-browser.spec.ts, whose reads it must not disturb.
// The refused-file and axe scenarios are in rules-import-refused.spec.ts.
//   1. valid-partial      choose → check → one unit changes → impact done → no reason → reason → Done → History row → rules put back
//   2. full-removes-one   a full file that deletes a product type: the red card, the warning, the button, discard

import { expect, test } from './support/e2e-test';
import { awaitImpact, checkFile, draftRequests, IMPACT_SPEC_TIMEOUT_MS, json, step } from './support/rules-import-page';
import {
  changeSets, countOf, currentRulesText, draftStatuses, fullRemovesOneFile, REMOVED_BY_FULL_FILE, undoChangeSet, validPartialFile,
} from './support/rules-import-files';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

test('valid-partial: check, review, the reason is required, applied, found in the History; then the rules are put back', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const sets = countOf('rule_change_sets');
  const openBefore = draftStatuses().filter((d) => d.status === 'open').length;
  const lastBefore = changeSets().at(-1)?.id ?? 0;
  const file = json('e2e-valid-partial.json', await validPartialFile(request));
  const requests = draftRequests(page);
  try {
    await checkFile(page, file);

    // Step 2 is folded to "file is valid", step 3 shows ONE unit changed (a Changed card of 1), nothing is written yet.
    await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
    await expect(step(page, 2)).toContainText('Tệp hợp lệ');
    const cards = page.locator('dl').filter({ has: page.getByText('Sửa', { exact: true }) });
    await expect(cards.getByRole('definition')).toHaveText(['0', '1', '0']);
    await expect(page.getByRole('region', { name: /^Bước 3\/4/ }).getByText('e2e-valid-partial.json')).toBeVisible();
    expect(countOf('rule_change_sets')).toBe(sets);
    expect(draftStatuses().filter((d) => d.status === 'open')).toHaveLength(openBefore + 1);

    // The impact is worked out by the worker; Apply opens once it is there.
    const apply = page.getByRole('button', { name: 'Áp dụng thay đổi…' });
    await awaitImpact(page);
    await expect(apply).toBeEnabled();

    // No reason: said in the dialog, the field takes the focus, nothing is sent.
    await apply.click();
    const dialog = page.getByRole('dialog', { name: 'Áp dụng thay đổi này?' });
    await expect(dialog.getByRole('textbox', { name: 'Lý do thay đổi' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(dialog.getByText('Cần ghi lý do để áp dụng.')).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Lý do thay đổi' })).toBeFocused();
    expect(requests.filter((r) => r.endsWith('/apply'))).toEqual([]);

    // With a reason: Done, the way to the History, no toast and no undo promise.
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: đổi nhóm của Lovepop Card');
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Đã nhập xong')).toBeVisible();
    await expect(page.getByText('Đã nhập xong')).toHaveCount(1);
    await expect(page.getByRole('button', { name: /Hoàn tác/ })).toHaveCount(0);

    const set = changeSets().at(-1)!;
    expect(changeSets()).toHaveLength(sets + 1);
    expect(set).toMatchObject({ source: 'import', reason: 'e2e: đổi nhóm của Lovepop Card' });
    expect(set.source_ref).toMatch(/^file:e2e-valid-partial\.json;sha256:[0-9a-f]{64}$/);
    await expect(page.getByText(`Lần thay đổi #${set.id}: 1 đơn vị đổi.`)).toBeVisible();

    await page.getByRole('link', { name: /Xem trong Lịch sử/ }).click();
    await expect(page).toHaveURL(new RegExp(`/rules/history\\?set=${set.id}$`));
    const row = page.locator('#change-sets').getByRole('row', { name: /Nhập từ file/ }).filter({ hasText: 'e2e: đổi nhóm của Lovepop Card' });
    await expect(row).toBeVisible();
    await expect(row).toContainText('e2e-valid-partial.json');
  } finally {
    // Whatever failed above, every change set this test made is undone (computed from the count, not from a step that may not have run).
    for (const made of changeSets().filter((c) => c.id > lastBefore).reverse()) await undoChangeSet(request, made.id);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('full-removes-one: the red card and the warning name the product type, the button says what it deletes, discarding changes nothing', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const sets = countOf('rule_change_sets');
  await checkFile(page, json('e2e-full.json', await fullRemovesOneFile(request)));

  await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
  const cards = page.locator('dl').filter({ has: page.getByText('Xóa', { exact: true }) });
  await expect(cards.getByRole('definition')).toHaveText(['0', '0', '1']);
  const warning = page.getByRole('alert').filter({ hasText: 'Tệp là bộ đầy đủ: 1 hồ sơ sẽ bị xóa' });
  await expect(warning).toContainText(REMOVED_BY_FULL_FILE.replace('product-types/', ''));
  await expect(page.getByText('Bộ đầy đủ: hồ sơ không có trong tệp sẽ bị xóa')).toBeVisible();

  await awaitImpact(page);
  await expect(page.getByRole('button', { name: 'Áp dụng thay đổi…' })).toBeEnabled();
  await page.getByRole('button', { name: 'Áp dụng thay đổi…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Áp dụng và xóa 1 hồ sơ' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Bỏ tệp này' }).click();
  await expect(step(page, 1)).toContainText('Chưa chọn tệp');
  expect(draftStatuses().at(-1)).toMatchObject({ status: 'discarded', kind: 'import' });
  expect(countOf('rule_change_sets')).toBe(sets);
  expect(await currentRulesText(request)).toBe(before);
});
