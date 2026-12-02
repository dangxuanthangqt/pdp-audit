// History filters, the axe and 375 px checks of the undo pages, and a set the app wrote (rule import and editing, phase 08) on the E2E
// database. WRITES the rules like rules-undo-history.spec.ts (so it sorts after rules-shared-edit*) and writes them back in `finally`.
//   3. filters      Source and Edited by narrow the sets and the count line; the links keep the filters; changing a filter with a set
//                   open closes it with no error banner (a number that is no change set at all is still said)
//   4. axe-and-375  the history page with filters and an open set, the undo page (review, dialog, refusal): axe finds nothing serious
//                   and nothing scrolls sideways at 375 px
//   5. app-written  a set the app wrote has no button and says why; its undo page only explains (no draft is made); a bad id is a 404

import { expect, test } from './support/e2e-test';
import { countOf, currentRulesText, exportedRules, validPartialFile } from './support/rules-import-files';
import { awaitImpact, IMPACT_SPEC_TIMEOUT_MS, noSidewaysScroll, seriousViolations, settled } from './support/rules-import-page';
import { editProfile, importFile, note, putRulesBack, sourceCount } from './support/rules-undo-files';
import { queryAll, queryOne } from './support/test-database';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

test('filters: Source and Edited by narrow the sets and the count; links keep the filters; a filter changed with a set open closes it quietly', async ({ page, request }) => {
  const snapshot = await exportedRules(request);
  const before = await currentRulesText(request);
  try {
    const edit = await editProfile(request, 'bouquet', note('e2e filters'), 'e2e: sửa tay để lọc');
    const imported = await importFile(request, await validPartialFile(request), 'e2e-filter-import.json', 'e2e: nhập để lọc');
    const actor = queryOne<{ actor: string }>('SELECT actor FROM rule_change_sets WHERE id = ?', edit)!.actor;
    const countLine = (n: number) => page.getByText(`${n} lần thay đổi khớp bộ lọc.`);

    await page.goto('/rules/history');
    await expect(page.getByLabel('Nguồn').locator('option')).toHaveText(['Tất cả', 'Sửa tay', 'Nhập từ file', 'Hoàn tác', 'Dữ liệu gốc', 'Nâng cấp', 'Đồng bộ từ file gốc']);
    await expect(page.getByLabel('Người sửa').locator('option').first()).toHaveText('Tất cả');

    await page.getByLabel('Nguồn').selectOption({ label: 'Sửa tay' });
    await expect(page).toHaveURL(/source=ui/);
    await expect(countLine(sourceCount('ui'))).toBeVisible();
    const table = page.locator('#change-sets');
    await expect(table.getByRole('row').filter({ hasText: 'Nhập từ file' })).toHaveCount(0);
    await expect(table.getByRole('row').filter({ hasText: 'e2e: sửa tay để lọc' })).toBeVisible();

    await page.getByLabel('Người sửa').selectOption(actor);
    await expect(page).toHaveURL(/actor=/);
    const mine = queryAll('SELECT id FROM rule_change_sets WHERE source = ? AND actor = ?', 'ui', actor).length;
    await expect(countLine(mine)).toBeVisible();
    const openLink = table.getByRole('link', { name: `Mở lần thay đổi #${edit}` });
    const href = (await openLink.getAttribute('href'))!;
    expect(href).toContain('source=ui');
    expect(href).toContain('actor=');
    expect(href).toContain(`set=${edit}`);

    // The app's own name is one of the actors; its sets are not hand edits.
    await page.goto('/rules/history?actor=app-startup');
    await expect(page.getByLabel('Người sửa')).toHaveValue('app-startup');
    await expect(page.locator('#change-sets').getByRole('row').filter({ hasText: 'e2e: sửa tay để lọc' })).toHaveCount(0);

    // A set is open, then a filter changes so it no longer matches: it closes, and no banner says a parameter was wrong.
    await page.goto(`/rules/history?set=${imported}`);
    await expect(page.getByText(`Lần #${imported} đã đổi 1 đơn vị (1 mục).`)).toBeVisible();
    await page.getByLabel('Nguồn').selectOption({ label: 'Sửa tay' });
    await expect(page).toHaveURL(/source=ui/);
    await expect(countLine(sourceCount('ui'))).toBeVisible();
    await expect(page.getByText(`Lần #${imported} đã đổi`)).toHaveCount(0);
    await expect(page.getByText('Đã bỏ bộ lọc không hợp lệ')).toHaveCount(0);

    // A number that is no change set at all is still said.
    await page.goto('/rules/history?set=99999999');
    await expect(page.getByText('Đã bỏ bộ lọc không hợp lệ')).toBeVisible();
  } finally {
    await putRulesBack(request, snapshot);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('axe-and-375: the history with filters and an open set, the undo page (review, dialog, refusal) have no serious violation and do not scroll sideways', async ({ page, request }) => {
  const snapshot = await exportedRules(request);
  const before = await currentRulesText(request);
  try {
    const first = await editProfile(request, 'bouquet', note('e2e axe A'), 'e2e: axe A');
    const second = await editProfile(request, 'bouquet', note('e2e axe B'), 'e2e: axe B');
    const actor = queryOne<{ actor: string }>('SELECT actor FROM rule_change_sets WHERE id = ?', second)!.actor;
    const pages = async (label: string) => {
      await page.goto(`/rules/history?actor=${encodeURIComponent(actor)}&source=ui&set=${second}`);
      await expect(page.getByRole('link', { name: 'Hoàn tác lần này' })).toBeVisible();
      await settled(page);
      expect(await seriousViolations(page), `${label}: history`).toEqual([]);
      expect(await noSidewaysScroll(page), `${label}: history scrolls sideways`).toBe(true);

      await page.goto(`/rules/history/${second}/undo`);
      await awaitImpact(page);
      await settled(page);
      expect(await seriousViolations(page), `${label}: undo review`).toEqual([]);
      expect(await noSidewaysScroll(page), `${label}: undo review scrolls sideways`).toBe(true);
      await page.getByRole('button', { name: 'Hoàn tác…' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await settled(page);
      expect(await seriousViolations(page), `${label}: undo dialog`).toEqual([]);
      await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click();

      await page.goto(`/rules/history/${first}/undo`);
      await expect(page.getByRole('heading', { level: 2, name: `Chưa hoàn tác được lần #${first}` })).toBeFocused();
      await settled(page);
      expect(await seriousViolations(page), `${label}: undo refusal`).toEqual([]);
      expect(await noSidewaysScroll(page), `${label}: undo refusal scrolls sideways`).toBe(true);
    };
    await pages('1440');
    await page.setViewportSize({ width: 375, height: 800 });
    await pages('375');
  } finally {
    await putRulesBack(request, snapshot);
  }
  expect(await currentRulesText(request)).toBe(before);
});

test('app-written: a set the app wrote has no button and says why; its undo page only explains and makes no draft', async ({ page }) => {
  const first = queryOne<{ id: number; source: string }>('SELECT id, source FROM rule_change_sets ORDER BY id LIMIT 1')!;
  expect(['python-sync', 'seed', 'upgrade']).toContain(first.source);
  const drafts = countOf('rule_drafts');
  await page.goto(`/rules/history?set=${first.id}`);
  await expect(page.getByText('Lần này do app tự ghi (dữ liệu gốc, đồng bộ hoặc nâng cấp) nên không hoàn tác được.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Hoàn tác lần này' })).toHaveCount(0);

  await page.goto(`/rules/history/${first.id}/undo`);
  await expect(page.getByRole('heading', { level: 1, name: `Hoàn tác lần #${first.id}` })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: `Lần #${first.id} không hoàn tác được` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hoàn tác…' })).toHaveCount(0);
  expect(countOf('rule_drafts')).toBe(drafts);
  expect((await page.goto('/rules/history/99999999/undo'))?.status()).toBe(404);
  expect((await page.goto('/rules/history/abc/undo'))?.status()).toBe(404);
});
