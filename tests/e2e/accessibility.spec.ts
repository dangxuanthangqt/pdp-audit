// axe-core on every page of the app (light theme only): no serious or critical violation. Each page waits for a role or
// name that only shows once its data is on screen, so axe never measures a loading state.
// The script is injected from the local axe-core package (no network).

import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';
import { GUIDE_SCREEN_SLUGS } from '../../components/features/guide/guide-screen-spec-types';
import { expect, test } from './support/e2e-test';
import { queryOne } from './support/test-database';

const AXE_SCRIPT = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** First product of holiday-card-packs in the run's database (the product page needs a real handle). */
const productPath = (): string => {
  const row = queryOne<{ handle: string }>('SELECT handle FROM collection_products WHERE collection = ? ORDER BY position LIMIT 1', 'holiday-card-packs');
  if (!row) throw new Error('holiday-card-packs has no product in the test database');
  return `/products/${encodeURIComponent(row.handle)}`;
};

/** The first change set of the run's database (written by the app itself): the history opened on it, and its undo page. */
const firstSet = (): { id: number; actor: string } => {
  const row = queryOne<{ id: number; actor: string }>('SELECT id, actor FROM rule_change_sets ORDER BY id LIMIT 1');
  if (!row) throw new Error('the test database has no change set');
  return row;
};

/** Each page with the state that says its data is on screen (server-rendered, or fetched by a client component). */
const PAGES: { path: string | (() => string); /** Test name of a page whose path is only known at run time. */ title?: string; ready: (page: Page) => Promise<void> }[] = [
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
  { path: '/collections', ready: (page) => expect(page.getByRole('table', { name: 'Danh sách collection' }).getByRole('link').first()).toBeVisible() },
  { path: productPath, title: '/products/<first of holiday-card-packs>', ready: (page) => expect(page.getByRole('table', { name: /^Các check của / }).getByRole('row').nth(1)).toBeVisible() },
  { path: '/season', ready: (page) => expect(page.getByRole('table', { name: 'Các dịp sắp tới trong 90 ngày' }).getByRole('link').first()).toBeVisible() },
  { path: '/season/christmas', ready: (page) => expect(page.getByRole('table', { name: 'Collection theo mùa của Christmas' }).getByRole('row').nth(1)).toBeVisible() },
  { path: '/mismatches', ready: (page) => expect(page.getByRole('main').getByRole('table').first().getByRole('row').nth(1)).toBeVisible() },
  { path: '/sources', ready: (page) => expect(page.getByRole('region', { name: /^Lịch sử lần chạy/ }).first()).toBeVisible() },
  { path: '/settings', ready: (page) => expect(page.getByRole('region', { name: /^Ngưỡng chung/ }).getByRole('term').first()).toBeVisible() },
  { path: '/reports', ready: (page) => expect(page.getByRole('region', { name: /^Quy tắc sai/ })).toBeVisible() },
  { path: '/rules', ready: (page) => expect(page.locator('tbody#lovepop-card-pack')).toBeAttached() },
  { path: '/rules/catalog', ready: (page) => expect(page.locator('#PRICE-REF-PACK')).toBeVisible() },
  { path: '/rules/shared', ready: (page) => expect(page.locator('#shared-seasons--occasions')).toBeVisible() },
  { path: '/rules/history', ready: (page) => expect(page.locator('#change-sets')).toBeVisible() },
  {
    title: '/rules/history?actor=<first set actor>&set=<first set>',
    path: () => `/rules/history?actor=${encodeURIComponent(firstSet().actor)}&set=${firstSet().id}`,
    ready: (page) => expect(page.getByText(/lần thay đổi khớp bộ lọc\.$/)).toBeVisible(),
  },
  {
    title: '/rules/history/<first set>/undo',
    path: () => `/rules/history/${firstSet().id}/undo`,
    ready: (page) => expect(page.getByRole('heading', { level: 2, name: /^Lần #\d+ không hoàn tác được$/ })).toBeVisible(),
  },
  { path: '/rules/import', ready: (page) => expect(page.getByRole('list', { name: 'Các bước nhập tệp quy tắc' })).toBeVisible() },
  { path: '/rules/product-types/bouquet/edit', ready: (page) => expect(page.getByRole('form', { name: 'Biểu mẫu hồ sơ sản phẩm' })).toBeVisible() },
  { path: '/rules/product-types/new', ready: (page) => expect(page.getByRole('form', { name: 'Biểu mẫu hồ sơ sản phẩm' })).toBeVisible() },
  { path: '/rules/product-types/new?configuration=Giant+Card', ready: (page) => expect(page.getByText('Hồ sơ mới cho giá trị Odoo')).toBeVisible() },
  { path: '/rules/shared/thresholds/edit', ready: (page) => expect(page.getByRole('form', { name: 'Biểu mẫu cấu hình chung' })).toBeVisible() },
  { path: '/rules/shared/odoo-columns/edit', ready: (page) => expect(page.getByRole('form', { name: 'Biểu mẫu cấu hình chung' })).toBeVisible() },
  { path: '/guide', ready: (page) => expect(page.getByRole('heading', { level: 1, name: 'Hướng dẫn' })).toBeVisible() },
  { path: '/guide/rule-file', ready: (page) => expect(page.getByRole('heading', { level: 1, name: 'Viết tệp quy tắc' })).toBeVisible() },
  { path: '/guide/how-it-works', ready: (page) => expect(page.getByRole('heading', { level: 1, name: 'Cách app so sánh và đánh giá' })).toBeVisible() },
  // The 12 per-screen guide pages (static text, server-rendered).
  ...GUIDE_SCREEN_SLUGS.map((slug) => ({
    path: `/guide/${slug}`,
    ready: (page: Page) => expect(page.getByRole('heading', { level: 2, name: 'Xem thêm' })).toBeVisible(),
  })),
];

for (const { path, title, ready } of PAGES) {
  test(`axe: no serious or critical violation on ${typeof path === 'string' ? path : title}`, async ({ page }) => {
    await page.goto(typeof path === 'string' ? path : path());
    await ready(page);
    await page.addScriptTag({ path: AXE_SCRIPT });
    const results = await page.evaluate(() => (window as unknown as { axe: { run: (ctx: Document) => Promise<AxeResults> } }).axe.run(document));
    const blocking = results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.length}×, e.g. ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')})`);
    expect(blocking).toEqual([]);
  });
}
