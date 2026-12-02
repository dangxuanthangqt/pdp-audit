// The shared settings edit pages (rule import and editing, phase 06), the long forms and the states around them. Scenario 5 of the plan:
// the rules move under an open form (Open the new version), leaving with unsaved edits asks, axe finds nothing serious, the search in the
// 174-word list, nothing scrolls sideways at 375 px. The one thing it writes (another group, as "someone else") is undone in `finally`.
// Sorts after rules-profile-edit.spec.ts like rules-shared-edit.spec.ts (their draft counts are taken before they run).

import { expect, test } from './support/e2e-test';
import { changeSets, currentRulesText, undoChangeSet } from './support/rules-import-files';
import { IMPACT_SPEC_TIMEOUT_MS, noSidewaysScroll, seriousViolations, settled } from './support/rules-import-page';
import { openSharedEdit, sharedEditPath, sharedValue, writeSharedValue } from './support/rules-shared-page';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

/** Every change set made since `last`, newest first, undone: whatever failed above, the rules are put back. */
async function putBack(request: Parameters<typeof undoChangeSet>[0], last: number): Promise<void> {
  for (const made of changeSets().filter((c) => c.id > last).reverse()) await undoChangeSet(request, made.id);
}

const reviewButton = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Xem thay đổi' });

test('conflict-leave-axe: the rules move under an open form; leaving asks; axe finds nothing serious; search; nothing scrolls sideways at 375 px', async ({ page, request }) => {
  const before = await currentRulesText(request);
  const last = changeSets().at(-1)?.id ?? 0;
  const keywords = await sharedValue(request, 'title-keywords');
  try {
    // Someone else changes another group while the form is open.
    await openSharedEdit(page, 'thresholds');
    const moved = await writeSharedValue(request, 'title-keywords', { ...keywords, title_edge_cases: (keywords.title_edge_cases as { reason: string }[]).map((k, i) => (i === 0 ? { ...k, reason: `${k.reason} (e2e)` } : k)) }, 'e2e: someone else changed the rules');
    await page.getByLabel(/^SKU cũ tối đa/).fill('5002');
    await expect(page.getByText(`Quy tắc vừa đổi bởi bộ #${moved}`)).toBeVisible();
    await expect(reviewButton(page)).toBeDisabled();
    await page.getByRole('button', { name: 'Mở lại bản mới' }).click();
    await expect(page.getByText('Chưa đổi gì.', { exact: true })).toBeVisible();
    await expect(page.getByLabel(/^SKU cũ tối đa/)).toHaveValue('5000');
    await expect(page.getByText(/^Quy tắc vừa đổi/)).toHaveCount(0);

    // Axe at the start and with an unsaved edit, then leaving asks.
    await settled(page);
    expect(await seriousViolations(page), 'thresholds').toEqual([]);
    await page.getByLabel(/^SKU cũ tối đa/).fill('5003');
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Quy tắc' }).click();
    const leave = page.getByRole('dialog', { name: 'Rời trang này?' });
    await expect(leave).toBeVisible();
    await expect(leave.getByText('Bạn đã sửa cấu hình nhưng chưa lưu.')).toBeVisible();
    await leave.getByRole('button', { name: 'Hủy' }).click();
    await expect(page).toHaveURL(new RegExp(`${sharedEditPath('thresholds')}$`));
    await expect(page.getByLabel(/^SKU cũ tối đa/)).toHaveValue('5003');
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Quy tắc' }).click();
    await page.getByRole('dialog', { name: 'Rời trang này?' }).getByRole('button', { name: 'Rời đi' }).click();
    await expect(page).toHaveURL(/\/rules$/);

    // The long list: 174 words in compact rows; the search hides rows without removing them.
    await openSharedEdit(page, 'spelling');
    const brand = page.getByRole('group', { name: 'Từ trong tên sản phẩm' });
    await expect(brand.getByRole('textbox', { name: /^Từ \d+$/ })).toHaveCount(174);
    await settled(page);
    expect(await seriousViolations(page), 'spelling').toEqual([]);
    await brand.getByRole('searchbox', { name: /^Tìm trong danh sách/ }).fill('lovepop');
    const shown = await brand.getByRole('textbox', { name: /^Từ \d+$/ }).evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((w) => w.toLowerCase().includes('lovepop'))).toBe(true);
    await brand.getByRole('searchbox', { name: /^Tìm trong danh sách/ }).fill('');
    await expect(brand.getByRole('textbox', { name: /^Từ \d+$/ })).toHaveCount(174);

    // 375 px: the longest forms; no sideways scroll, no serious violation.
    await page.setViewportSize({ width: 375, height: 800 });
    for (const unit of ['seasons', 'collection-children', 'recipients', 'odoo-columns', 'naming']) {
      await openSharedEdit(page, unit);
      await settled(page);
      expect(await noSidewaysScroll(page), `${unit} scrolls sideways at 375 px`).toBe(true);
      expect(await seriousViolations(page), `${unit} at 375 px`).toEqual([]);
    }
  } finally {
    await putBack(request, last);
  }
  expect(await currentRulesText(request)).toBe(before);
});
