// axe-core on the busiest pages (dashboard, collection detail, image check) and the 4 Rules pages: no serious or critical
// violation.
// The script is injected from the local axe-core package (no network).

import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';
import { expect, test } from './support/e2e-test';

const AXE_SCRIPT = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** Each page with the state that says its data is on screen (server-rendered, or fetched by a client component). */
const PAGES: { path: string; ready: (page: Page) => Promise<void> }[] = [
  {
    path: '/',
    // The dashboard fades its blocks in (DESIGN.md direction B): measure contrast on the settled page, not mid-fade.
    // Infinite animations (running-job pulse/shimmer) never finish and do not change text colour, so they are skipped.
    ready: async (page) => {
      await expect(page.getByRole('region', { name: 'Số liệu tổng' })).toBeVisible();
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity),
      );
    },
  },
  {
    path: '/collections/holiday-card-packs',
    ready: (page) => expect(page.getByRole('table', { name: 'Sản phẩm của collection Holiday Card Packs' }).getByRole('link').first()).toBeVisible(),
  },
  {
    path: '/image-check?collection=holiday-card-packs',
    ready: (page) => expect(page.getByRole('region', { name: 'Tiến độ kiểm tra ảnh' })).not.toContainText('Đang đọc tiến độ'),
  },
  { path: '/rules', ready: (page) => expect(page.locator('tbody#lovepop-card-pack')).toBeAttached() },
  { path: '/rules/catalog', ready: (page) => expect(page.locator('#PRICE-REF-PACK')).toBeVisible() },
  { path: '/rules/shared', ready: (page) => expect(page.locator('#shared-seasons--occasions')).toBeVisible() },
  { path: '/rules/history', ready: (page) => expect(page.getByRole('heading', { level: 2, name: /^File quy tắc gốc \(chỉ xem\)/ })).toBeVisible() },
];

for (const { path, ready } of PAGES) {
  test(`axe: no serious or critical violation on ${path}`, async ({ page }) => {
    await page.goto(path);
    await ready(page);
    await page.addScriptTag({ path: AXE_SCRIPT });
    const results = await page.evaluate(() => (window as unknown as { axe: { run: (ctx: Document) => Promise<AxeResults> } }).axe.run(document));
    const blocking = results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.length}×, e.g. ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')})`);
    expect(blocking).toEqual([]);
  });
}
