// Real data, no network: the daily workflow on a product of a collection scanned by 02 (or, when that scan was skipped, the
// results already in the copy): one review, a bulk review, "Đã sửa", then Done and undo. The product is found at run time
// (first one of a target collection with enough unreviewed rows), never named. The database is a throw-away copy.

import type { ProductView } from '@/lib/views/types';
import { apiWrite, showPassingRows } from '../e2e/support/listing-table';
import { collectionReadModel } from '../e2e/support/read-models';
import { queryAll, queryOne } from '../e2e/support/test-database';
import { expect, test } from './support/real-e2e-test';
import { markTouched } from './support/touched-products';

test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 1440, height: 2000 } }); // one product with all its rows fits the scroll area: nothing is virtualised away

interface Picked { collection: string; product: ProductView; key: string }
let picked: Picked | undefined;

const reviewRows = (key: string) =>
  queryAll<{ check_item: string; review_status: string | null; status_at_review: string | null }>(
    'SELECT check_item, review_status, status_at_review FROM reviews WHERE product_key = ? AND review_status IS NOT NULL ORDER BY check_item', key);

test('a single review, a bulk review and "Đã sửa" are saved and shown after a reload', async ({ page, request, run, targets }) => {
  for (const t of targets) {
    const view = await collectionReadModel(request, t.handle);
    const product = view.products.find((p) => p.rows.filter((r) => !r.review_status && r.item !== 'image_desc').length >= 3);
    if (product) { picked = { collection: t.handle, product, key: product.sku || product.handle }; break; }
  }
  test.skip(!picked, 'no product of the target collections has 3 unreviewed rows (scan first, or name collections with E2E_REAL_COLLECTIONS)');
  if (!picked) return;
  const { collection, product, key } = picked;
  markTouched(run, product.handle);

  const free = product.rows.filter((r) => !r.review_status && r.item !== 'image_desc');
  const single = free[0]!;
  const bulk = free.slice(1, 6);
  const reviewOf = (label: string) => page.getByRole('combobox', { name: `Review cho ${label} của ${product.title}` });

  await page.goto(`/collections/${collection}?q=${encodeURIComponent(product.sku || product.handle)}`);
  await showPassingRows(page);

  const saved = apiWrite(page, '/api/reviews');
  await reviewOf(single.label).selectOption({ label: 'Ổn' });
  await saved;
  await page.reload();
  await expect(reviewOf(single.label)).toHaveValue('OK');
  const autoNow = queryOne<{ status: string }>('SELECT status FROM check_results WHERE handle = ? AND check_item = ?', product.handle, single.item);
  expect(queryOne('SELECT 1 AS x FROM reviews WHERE product_key = ?', key), 'a review row was written under sku || handle').toBeTruthy();
  expect(reviewRows(key).find((r) => r.check_item === single.item)).toMatchObject({ review_status: 'OK', status_at_review: autoNow?.status });

  for (const r of bulk) await page.getByRole('checkbox', { name: `Chọn ${r.label} của ${product.title}` }).check();
  const bar = page.getByRole('region', { name: 'Thao tác hàng loạt' });
  const bulkSaved = apiWrite(page, '/api/reviews/bulk');
  await bar.getByRole('button', { name: `Review: Cần sửa (${bulk.length} dòng)` }).click();
  await bulkSaved;
  await expect(bar).toBeHidden();

  const fixed = bulk[0]!;
  const fixedSaved = apiWrite(page, '/api/reviews');
  await reviewOf(fixed.label).selectOption({ label: 'Đã sửa' });
  await fixedSaved;

  await page.reload();
  await expect(reviewOf(single.label)).toHaveValue('OK');
  await expect(reviewOf(fixed.label)).toHaveValue('FIXED');
  for (const r of bulk.slice(1)) await expect(reviewOf(r.label), r.label).toHaveValue('NEEDS_FIX');

  const expected = Object.fromEntries([[single.item, 'OK'], [fixed.item, 'FIXED'], ...bulk.slice(1).map((r) => [r.item, 'NEEDS_FIX'])]);
  const stored = Object.fromEntries(reviewRows(key).filter((r) => r.check_item in expected).map((r) => [r.check_item, r.review_status]));
  expect(stored).toEqual(expected);
  const view = await collectionReadModel(request, collection, `q=${encodeURIComponent(product.sku || product.handle)}`);
  const row = view.products.find((p) => p.handle === product.handle)!;
  expect(Object.fromEntries(row.rows.filter((r) => r.item in expected).map((r) => [r.item, r.review_status]))).toEqual(expected);
});

test('Done hides the product and its sign-off is stored; "Hoàn tác Done" brings it back', async ({ page }) => {
  test.skip(!picked, 'the review test found no product to work on');
  if (!picked) return;
  const { collection, product, key } = picked;
  const q = encodeURIComponent(product.sku || product.handle);
  const link = page.locator(`a[href="/products/${encodeURIComponent(product.handle)}"]`);
  const productRow = page.getByRole('row').filter({ has: link });

  await page.goto(`/collections/${collection}?q=${q}`);
  await expect(link.first()).toBeVisible();
  const done = apiWrite(page, '/api/signoffs');
  await productRow.getByRole('button', { name: 'Done', exact: true }).click();
  await done;
  await expect(link).toHaveCount(0);
  expect(queryOne<{ done_at: string | null; reopened_at: string | null }>('SELECT done_at, reopened_at FROM signoffs WHERE sku = ?', key))
    .toMatchObject({ reopened_at: null });
  expect(queryOne<{ done_at: string | null }>('SELECT done_at FROM signoffs WHERE sku = ?', key)?.done_at).toBeTruthy();

  await page.reload();
  await expect(link).toHaveCount(0);
  await page.goto(`/collections/${collection}?q=${q}&show_done=1`);
  await expect(productRow.getByText(/^Done lúc /)).toBeVisible();

  const undone = apiWrite(page, '/api/signoffs');
  await productRow.getByRole('button', { name: 'Hoàn tác Done', exact: true }).click();
  await page.getByRole('dialog', { name: 'Hoàn tác Done?' }).getByRole('button', { name: 'Hoàn tác Done', exact: true }).click(); // the app asks first
  await undone;
  await expect(productRow.getByText(/^Done lúc /)).toHaveCount(0);
  expect(queryOne('SELECT 1 AS x FROM signoffs WHERE sku = ?', key), 'undo forgets the sign-off').toBeUndefined();

  await page.goto(`/collections/${collection}?q=${q}`);
  await expect(link.first()).toBeVisible();
});
