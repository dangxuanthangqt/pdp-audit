// The Rules pages (UI plan 261201-1558 phase 10) on the E2E database, whose rules the app seeded at start from
// rules/rules-seed.json (one seed change set): from a product type to its catalog rule, from a catalog param to the
// shared key, and the history page. Read only: nothing here writes.

import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from './support/e2e-test';
import { PROJECT_ROOT } from './support/seed-run-directory';

test('/rules: the pack-bundle tab, Lovepop Card Pack opened, its 3-Pack prices and decision, then PRICE-REF-PACK', async ({ page }) => {
  await page.goto('/rules');
  await expect(page.getByRole('navigation', { name: 'Quy tắc' }).getByRole('link', { name: 'Hồ sơ sản phẩm' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('navigation', { name: 'Lọc theo nhóm' }).getByRole('link', { name: /^Pack \/ bundle/ }).click();
  await expect(page).toHaveURL(/\/rules\?group=pack-bundle$/);

  const pack = page.locator('tbody#lovepop-card-pack');
  const threePack = pack.getByRole('row', { name: /^Pop-Up Card 3-Pack/ }); // the price row, not the detail row around it
  await expect(threePack).toBeHidden();
  await pack.getByText('Lovepop Card Pack', { exact: true }).click();
  await expect(threePack).toBeVisible();
  await expect(threePack.getByRole('cell')).toHaveText(['$34', '$41']);
  await expect(threePack.getByText(/Quyết định: Vi · 2026-11-12/)).toBeVisible();

  await pack.getByRole('link', { name: 'PRICE-REF-PACK' }).click();
  await expect(page).toHaveURL(/\/rules\/catalog#PRICE-REF-PACK$/);
  await expect(page.locator('#PRICE-REF-PACK')).toBeInViewport();
  await expect(page.getByRole('navigation', { name: 'Quy tắc' }).getByRole('link', { name: 'Danh mục quy tắc' })).toHaveAttribute('aria-current', 'page');
});

test('/rules#<slug>: arriving by link opens that row, focuses its toggle, and it still collapses', async ({ page }) => {
  await page.goto('/rules#lovepop-card-pack');
  const pack = page.locator('tbody#lovepop-card-pack');
  const toggle = pack.locator('details');
  const threePack = pack.getByRole('row', { name: /^Pop-Up Card 3-Pack/ });
  await expect(toggle).toHaveJSProperty('open', true);
  await expect(threePack).toBeVisible();
  await expect(pack.locator('summary')).toBeFocused();
  await pack.locator('summary').click();
  await expect(toggle).toHaveJSProperty('open', false);
  await expect(threePack).toBeHidden();
});

test('/rules/catalog: the shared:seasons.occasions param opens the seasons key, occasions in their stored order', async ({ page }) => {
  const seed = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'rules', 'rules-seed.json'), 'utf8')) as { units: { unit: string; value: unknown }[] };
  const seasons = seed.units.find((u) => u.unit === 'shared/seasons')!.value as { occasions: { occasion: string }[] };
  const stored = seasons.occasions.map((o) => o.occasion);

  await page.goto('/rules/catalog');
  await page.locator('#SEASON-GAP').getByRole('link', { name: 'shared:seasons.occasions' }).click();
  await expect(page).toHaveURL(/\/rules\/shared#shared-seasons--occasions$/);
  const occasions = page.locator('#shared-seasons--occasions');
  await expect(occasions).toBeInViewport();
  const startsWith = (k: string) => new RegExp(`^${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  await expect(occasions.getByRole('rowheader')).toHaveText(stored.map(startsWith));
});

test('/rules/history: the seed change set opens on its leaves; new Odoo values are there, no original rule files', async ({ page }) => {
  await page.goto('/rules/history');
  const sets = page.locator('#change-sets');
  const sync = sets.getByRole('row', { name: /Khởi tạo từ bộ quy tắc gốc/ });
  await expect(sync).toHaveCount(1);
  await sync.getByRole('link', { name: 'Mở' }).click();
  await expect(page).toHaveURL(/\/rules\/history\?set=\d+$/);
  await expect(page.getByText('Thay đổi trong lần này')).toBeVisible();
  await expect(sets.getByRole('link', { name: 'product-types/lovepop-card-pack' })).toHaveAttribute('href', '/rules#lovepop-card-pack');
  await expect(page.locator('#unknown-odoo-values').getByRole('heading', { name: /Giá trị Odoo mới/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /^File quy tắc gốc/ })).toHaveCount(0);
});
