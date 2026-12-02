// Requirement E2E 1: the dashboard shows the season panel, the summary tiles, the missing reference prices and the
// data ages, each equal to the dashboard read model of the migrated golden database.

import { expect, test } from './support/e2e-test';
import { dashboardReadModel } from './support/read-models';

test('dashboard shows season panel, tiles, missing references and data ages from the read model', async ({ page }) => {
  const d = await dashboardReadModel();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

  // Data ages: every source with its age, the catalog size.
  const ages = page.getByRole('region', { name: 'Tuổi dữ liệu' });
  await expect(ages).toContainText('Sản phẩm trên site:');
  await expect(ages).toContainText(`Odoo (${d.status.odoo_source}):`);
  await expect(ages).toContainText('Link trang chủ:');
  await expect(ages).toContainText('Lịch lễ:');
  await expect(ages).toContainText(`Xem ${d.status.catalog_count} sản phẩm`);
  await expect(ages.locator('time')).toHaveCount(4);

  // Season panel: one row per upcoming occasion, in the read model's order.
  const season = page.getByRole('region', { name: /Ưu tiên mùa sắp tới/ });
  await expect(season).toContainText(`${d.seasons.lookahead} ngày tới`);
  expect(d.seasons.rows.length).toBeGreaterThan(0);
  const occasions = season.getByRole('table').locator('tbody tr td:first-child');
  await expect(occasions).toHaveText(d.seasons.rows.map((r) => r.label));

  // Tiles: the number above each label is the read model's.
  const tiles = page.getByRole('region', { name: 'Số liệu tổng' });
  const tile = (label: string) => tiles.getByText(label, { exact: true }).locator('xpath=preceding-sibling::p[1]');
  const expected: [string, number][] = [
    ['Sản phẩm đã kiểm tra', d.tiles.audited], ['Có dòng Lỗi', d.tiles.fail], ['Có dòng Kiểm thủ công', d.tiles.manual],
    ['Có dòng Thiếu tham chiếu', d.tiles.no_reference], ['Kiểm tra ảnh đang chờ', d.tiles.pending_images],
    ['Dòng đã đánh dấu “Cần sửa”', d.tiles.needs_fix], ['Sản phẩm đã Done', d.tiles.done],
  ];
  for (const [label, value] of expected) await expect(tile(label), label).toHaveText(value.toLocaleString('en-US'));
  expect(d.tiles.audited).toBeGreaterThan(0);

  // Missing reference prices: one row per group, what is missing and how many SKUs.
  const missing = page.getByRole('region', { name: /Thiếu giá tham chiếu/ }).first();
  await expect(missing).toContainText(`${d.missing_refs.length} nhóm`);
  expect(d.missing_refs.length).toBeGreaterThan(0);
  const rows = missing.getByRole('table', { name: 'Các nhóm thiếu giá hoặc quy tắc tham chiếu' }).locator('tbody tr');
  await expect(rows).toHaveCount(d.missing_refs.length);
  // The screen shows each piece of the "what" once (row 22 of the guide issue list); the read model keeps the repeats.
  const eachOnce = (what: string) => {
    const seen = new Set<string>();
    return what.split(' · ').map((p) => p.trim()).filter((p) => p && !seen.has(p.toLowerCase()) && seen.add(p.toLowerCase())).join(' · ');
  };
  await expect(rows.locator('td:nth-child(2)')).toHaveText(d.missing_refs.map((g) => eachOnce(g.what)));
  await expect(rows.locator('td:nth-child(3)')).toHaveText(d.missing_refs.map((g) => String(g.count)));
});
