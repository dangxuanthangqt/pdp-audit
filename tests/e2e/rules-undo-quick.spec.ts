// The "Hoàn tác" shortcut on the Done block after a save (plan 261202-2229 phase 12): it goes to the screen that reviews an undo
// with the reason already written, the person confirms, and the rules are as they were. WRITES the rules (one edit, one undo)
// and puts them back in `finally`; sorts after rules-undo-history*.spec.ts like the other specs that write.

import { expect, test } from './support/e2e-test';
import { changeSets, currentRulesText, undoChangeSet } from './support/rules-import-files';
import { awaitImpact, IMPACT_SPEC_TIMEOUT_MS } from './support/rules-import-page';
import { openApplyDialog } from './support/rules-profile-page';
import { openSharedEdit } from './support/rules-shared-page';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

test('after saving a setting, "Hoàn tác" opens the undo review with the reason filled in; confirming puts the old value back', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const last = changeSets().at(-1)?.id ?? 0;
  try {
    await openSharedEdit(page, 'thresholds');
    const box = page.getByLabel(/^SKU cũ tối đa/);
    await expect(box).toHaveValue('5000');
    await box.fill('5001');
    await page.getByRole('button', { name: 'Xem thay đổi' }).click();
    await awaitImpact(page);
    const dialog = await openApplyDialog(page);
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill('e2e: thử hoàn tác nhanh');
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Đã lưu cấu hình')).toBeVisible();
    const saved = changeSets().at(-1)!;

    await page.getByRole('link', { name: 'Hoàn tác', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/rules/history/${saved.id}/undo\?reason=`));
    await awaitImpact(page);
    await page.getByRole('button', { name: 'Hoàn tác…' }).click();
    const undo = page.getByRole('dialog', { name: `Hoàn tác lần #${saved.id}?` });
    await expect(undo.getByRole('textbox', { name: 'Lý do hoàn tác' })).toHaveValue('Hoàn tác ngay sau khi lưu');
    await undo.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
    await expect(page.getByText(`Đã hoàn tác lần #${saved.id}`)).toBeVisible();

    const undone = changeSets().at(-1)!;
    expect(undone).toMatchObject({ source: 'undo', reason: 'Hoàn tác ngay sau khi lưu' });
    expect(await currentRulesText(request)).toBe(before);
  } finally {
    // Only when the test did not get to the end (then the rules already are as they began).
    if ((await currentRulesText(request)) !== before) {
      for (const made of changeSets().filter((c) => c.id > last).reverse()) await undoChangeSet(request, made.id).catch(() => undefined);
    }
  }
});
