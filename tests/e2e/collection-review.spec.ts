// Requirements E2E 2 and 3 on holiday-card-packs (63 products in the golden database):
//   - the grid order of the page is the read model's, which is the stored live-grid order;
//   - a review on one row and a bulk review on five rows survive a reload; a review whose automatic result changed
//     afterwards (status changed in the test database) shows "Kết quả đã đổi từ lúc review".

import { expect, test } from './support/e2e-test';
import { apiWrite, listingRegion, productOrderInTable, showPassingRows } from './support/listing-table';
import { collectionReadModel } from './support/read-models';
import { execute, queryAll, queryOne } from './support/test-database';

const HANDLE = 'holiday-card-packs';
const TITLE = 'Holiday Card Packs';

// Tall window: one product with all 18 rows fits the listing's 70dvh scroll area, so no row is virtualised away.
test.use({ viewport: { width: 1440, height: 2000 } });

test('the grid lists the products in the read model order, which is the stored grid order', async ({ page, request }) => {
  const view = await collectionReadModel(request, HANDLE);
  const stored = queryAll<{ handle: string }>('SELECT handle FROM collection_products WHERE collection = ? ORDER BY position', HANDLE);
  expect(view.total).toBe(63);
  expect(view.products.map((p) => p.handle)).toEqual(stored.map((r) => r.handle));

  await page.goto(`/collections/${HANDLE}`);
  await expect(page.getByText(`Đang hiện ${view.shown_count} / ${view.total} sản phẩm`)).toBeVisible();
  expect(await productOrderInTable(listingRegion(page, TITLE))).toEqual(view.products.map((p) => p.handle));
});

test('a single and a bulk review survive a reload; a changed result is flagged on the reviewed row', async ({ page, request }) => {
  const view = await collectionReadModel(request, HANDLE);
  // First product with six unreviewed check rows stored in check_results (the image row is derived, not stored).
  const product = view.products.find((p) => p.sku && p.rows.filter((r) => !r.review_status && r.item !== 'image_desc').length >= 6);
  if (!product) throw new Error(`no product of ${HANDLE} has six unreviewed rows`);
  const [single, ...bulk] = product.rows.filter((r) => !r.review_status && r.item !== 'image_desc').slice(0, 6);
  if (!single) throw new Error('unreachable');
  const reviewOf = (label: string) => page.getByRole('combobox', { name: `Review cho ${label} của ${product.title}` });

  await page.goto(`/collections/${HANDLE}?q=${encodeURIComponent(product.sku)}`);
  await expect(page.getByText('Đang hiện 1 / 63 sản phẩm')).toBeVisible();
  await showPassingRows(page);

  const saved = apiWrite(page, '/api/reviews');
  await reviewOf(single.label).selectOption({ label: 'Cần sửa' });
  await saved;
  await expect(reviewOf(single.label)).toHaveValue('NEEDS_FIX');

  for (const r of bulk) await page.getByRole('checkbox', { name: `Chọn ${r.label} của ${product.title}` }).check();
  const bar = page.getByRole('region', { name: 'Thao tác hàng loạt' });
  const bulkSaved = apiWrite(page, '/api/reviews/bulk');
  await bar.getByRole('button', { name: 'Review: Ổn (5 dòng)' }).click();
  await bulkSaved;
  await expect(bar).toBeHidden(); // a successful bulk action clears the selection

  await page.reload();
  await expect(reviewOf(single.label)).toHaveValue('NEEDS_FIX');
  for (const r of bulk) await expect(reviewOf(r.label), r.label).toHaveValue('OK');
  const singleRow = page.getByRole('row').filter({ has: reviewOf(single.label) });
  await expect(singleRow.getByText('Kết quả đã đổi từ lúc review')).toHaveCount(0);

  // The automatic result of the reviewed row changes (as a rescan would): the review is flagged, not dropped.
  const before = queryOne<{ status: string }>('SELECT status FROM check_results WHERE handle = ? AND check_item = ?', product.handle, single.item);
  const changedTo = before?.status === 'FAIL' ? 'PASS' : 'FAIL';
  expect(execute('UPDATE check_results SET status = ? WHERE handle = ? AND check_item = ?', changedTo, product.handle, single.item)).toBe(1);
  await page.reload();
  await expect(singleRow.getByText('Kết quả đã đổi từ lúc review')).toBeVisible();
  await expect(reviewOf(single.label)).toHaveValue('NEEDS_FIX');
  for (const r of bulk) {
    const bulkRow = page.getByRole('row').filter({ has: reviewOf(r.label) });
    await expect(bulkRow.getByText('Kết quả đã đổi từ lúc review'), r.label).toHaveCount(0);
  }
});
