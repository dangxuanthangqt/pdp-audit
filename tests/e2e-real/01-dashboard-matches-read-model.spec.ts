// Real data, no network: the dashboard of the copy of the live database shows what its read model says. Every number
// comes from the read model of this copy, never from a constant, so it holds whatever the live data looks like today.

import { dashboardReadModel } from '../e2e/support/read-models';
import { expect, test } from './support/real-e2e-test';

test('dashboard tiles, data ages, season panel and missing references equal the read model', async ({ page }) => {
  const d = await dashboardReadModel();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

  const ages = page.getByRole('region', { name: 'Tuổi dữ liệu' });
  await expect(ages).toContainText('Sản phẩm trên site:');
  await expect(ages).toContainText(d.status.odoo_source ? `Odoo (${d.status.odoo_source}):` : 'Odoo:');
  await expect(ages).toContainText('Link trang chủ:');
  await expect(ages).toContainText('Lịch lễ:');
  if (d.status.catalog_count) await expect(ages).toContainText(`Xem ${d.status.catalog_count} sản phẩm`);

  const tiles = page.getByRole('region', { name: 'Số liệu tổng' });
  const tile = (label: string) => tiles.getByText(label, { exact: true }).locator('xpath=preceding-sibling::p[1]');
  const expected: [string, number][] = [
    ['Sản phẩm đã kiểm tra', d.tiles.audited], ['Có dòng Lỗi', d.tiles.fail], ['Có dòng Kiểm thủ công', d.tiles.manual],
    ['Có dòng Thiếu tham chiếu', d.tiles.no_reference], ['Kiểm tra ảnh đang chờ', d.tiles.pending_images],
    ['Dòng đã đánh dấu “Cần sửa”', d.tiles.needs_fix], ['Sản phẩm đã Done', d.tiles.done],
  ];
  for (const [label, value] of expected) await expect(tile(label), label).toHaveText(value.toLocaleString('en-US'));

  const season = page.getByRole('region', { name: /Ưu tiên mùa sắp tới/ });
  await expect(season).toContainText(`${d.seasons.lookahead} ngày tới`);
  if (d.seasons.rows.length > 0) {
    await expect(season.getByRole('table').locator('tbody tr td:first-child')).toHaveText(d.seasons.rows.map((r) => r.label));
  }

  if (d.missing_refs.length > 0) {
    const missing = page.getByRole('region', { name: /Thiếu giá tham chiếu/ }).first();
    await expect(missing).toContainText(`${d.missing_refs.length} nhóm`);
    const rows = missing.getByRole('table', { name: 'Các nhóm thiếu giá hoặc quy tắc tham chiếu' }).locator('tbody tr');
    await expect(rows).toHaveCount(d.missing_refs.length);
    await expect(rows.locator('td:nth-child(3)')).toHaveText(d.missing_refs.map((g) => String(g.count)));
  }
});
