// Undoing a change set on the screen (rule import and editing, phase 08) on the E2E database, the worker really computing the impact.
// This spec WRITES the rules (change sets through the API, undos on the screen), so it sorts after rules-profile-edit and
// rules-shared-edit*; whatever it writes, `finally` writes the rules back exactly as the snapshot had them.
//   1. import-then-undo   an imported file: History → Undo this change → review → impact → reason → Done (backup, focus) → the rules
//                         exported are the same text as before the import; ONE undo change set and one backup file
//   2. blocked-then-free  two edits of one profile: undoing the first is refused in words naming the second (no draft made); undoing
//                         the second, then the first, brings the rules back to the original
// (the filters, axe and 375 px, and a set the app wrote: rules-undo-history-filters.spec.ts)

import { expect, test } from './support/e2e-test';
import { changeSets, countOf, currentRulesText, draftStatuses, exportedRules, validPartialFile } from './support/rules-import-files';
import { awaitImpact, IMPACT_SPEC_TIMEOUT_MS } from './support/rules-import-page';
import { backupFileExists, editProfile, importFile, note, putRulesBack, sourceCount, undoOnScreen } from './support/rules-undo-files';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

test('import-then-undo: the way from the History to Done, the rules exported are the same text as before the import, one undo and one backup', async ({ page, request }) => {
  const snapshot = await exportedRules(request);
  const before = await currentRulesText(request);
  const undos = sourceCount('undo');
  try {
    const importId = await importFile(request, await validPartialFile(request), 'e2e-undo-import.json', 'e2e: nhập tệp để hoàn tác');
    expect(await currentRulesText(request)).not.toBe(before);

    await page.goto(`/rules/history?set=${importId}`);
    await expect(page.getByText(`Lần #${importId} đã đổi 1 đơn vị (1 mục).`)).toBeVisible();
    await page.getByRole('link', { name: 'Hoàn tác lần này' }).click();
    await expect(page).toHaveURL(new RegExp(`/rules/history/${importId}/undo$`));
    await expect(page.getByRole('heading', { level: 1, name: `Hoàn tác lần #${importId}` })).toBeVisible();
    await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
    expect(draftStatuses().at(-1)).toMatchObject({ kind: 'undo', status: 'open' });

    await awaitImpact(page);
    const open = page.getByRole('button', { name: 'Hoàn tác…' });
    await expect(open).toBeEnabled();
    await open.click();
    const dialog = page.getByRole('dialog', { name: `Hoàn tác lần #${importId}?` });
    await expect(dialog.getByRole('textbox', { name: 'Lý do hoàn tác' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
    await expect(dialog.getByText('Cần ghi lý do để áp dụng.')).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Lý do hoàn tác' }).fill('e2e: nhập nhầm tệp');
    const response = page.waitForResponse((r) => r.url().endsWith('/apply') && r.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
    const { backup, changeSetId } = (await (await response).json()) as { backup: string | null; changeSetId: number };

    await expect(page.getByText(`Đã hoàn tác lần #${importId}`)).toBeVisible();
    await expect(page.getByText(`Đã hoàn tác lần #${importId}`)).toHaveCount(1); // no toast says it twice
    await expect(page.getByText(`Lần thay đổi #${changeSetId}: 1 đơn vị đổi lại.`)).toBeVisible();
    await expect(page.getByText('App đã sao lưu dữ liệu trước khi hoàn tác.')).toBeVisible();
    await expect(page.locator('div[tabindex="-1"]').filter({ hasText: `Đã hoàn tác lần #${importId}` })).toBeFocused();
    expect(backup, 'the apply reports its backup').toMatch(/^before-rules-change-/);
    expect(backupFileExists(backup!), 'the backup file is on disk').toBe(true);
    expect(sourceCount('undo')).toBe(undos + 1);
    expect(changeSets().at(-1)).toMatchObject({ id: changeSetId, source: 'undo', source_ref: `undo:${importId}`, reason: 'e2e: nhập nhầm tệp' });
    expect(await currentRulesText(request)).toBe(before);
    expect(JSON.stringify((await exportedRules(request)).units)).toBe(JSON.stringify(snapshot.units));

    // The History now says so on both sets, and the import has no button any more.
    await page.getByRole('link', { name: /Xem trong Lịch sử/ }).click();
    await expect(page).toHaveURL(new RegExp(`/rules/history\\?set=${changeSetId}$`));
    await expect(page.getByText(`Lần #${changeSetId} đã đổi 1 đơn vị (1 mục).`)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Hoàn tác lần này' })).toBeVisible(); // an undo can be undone (a redo)
    await page.goto(`/rules/history?set=${importId}`);
    await expect(page.getByText(`Đã hoàn tác bởi lần #${changeSetId}.`)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Hoàn tác lần này' })).toHaveCount(0);
  } finally {
    await putRulesBack(request, snapshot);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('blocked-then-free: undoing the first of two edits is refused in words naming the second; newest first, both can be undone', async ({ page, request }) => {
  const snapshot = await exportedRules(request);
  const before = await currentRulesText(request);
  try {
    const first = await editProfile(request, 'bouquet', note('e2e A'), 'e2e: A');
    const second = await editProfile(request, 'bouquet', note('e2e B'), 'e2e: B');
    const drafts = countOf('rule_drafts');

    await page.goto(`/rules/history/${first}/undo`);
    const title = page.getByRole('heading', { level: 2, name: `Chưa hoàn tác được lần #${first}` });
    await expect(title).toBeFocused();
    await expect(page.getByText(`Sau lần #${first}, 1 đơn vị của lần này còn được đổi ở:`)).toBeVisible();
    await expect(page.getByText('product-types/bouquet', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: `Mở lần #${second}` })).toHaveAttribute('href', `/rules/history?set=${second}`);
    await expect(page.getByText('Hoàn tác các lần này từ mới nhất về cũ nhất, rồi quay lại.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hoàn tác…' })).toHaveCount(0);
    expect(countOf('rule_drafts'), 'a refusal makes no draft').toBe(drafts);
    expect(await currentRulesText(request)).not.toBe(before);

    await page.getByRole('link', { name: `Hoàn tác lần #${second}` }).click();
    await expect(page).toHaveURL(new RegExp(`/rules/history/${second}/undo$`));
    await awaitImpact(page);
    await page.getByRole('button', { name: 'Hoàn tác…' }).click();
    await page.getByRole('dialog').getByRole('textbox', { name: 'Lý do hoàn tác' }).fill('e2e: gỡ B');
    await page.getByRole('dialog').getByRole('button', { name: 'Hoàn tác', exact: true }).click();
    await expect(page.getByText(`Đã hoàn tác lần #${second}`)).toBeVisible();

    await undoOnScreen(page, first, 'e2e: gỡ A');
    expect(await currentRulesText(request)).toBe(before);
    expect(JSON.stringify((await exportedRules(request)).units)).toBe(JSON.stringify(snapshot.units));
    expect(changeSets().slice(-4).map((c) => c.source)).toEqual(['ui', 'ui', 'undo', 'undo']);
  } finally {
    await putRulesBack(request, snapshot);
  }
  expect(await currentRulesText(request)).toBe(before);
});
