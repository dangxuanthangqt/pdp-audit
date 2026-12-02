// Requirement E2E 4 on beach-christmas-cards: Done hides the product; its price then changes in the test database (as
// the catalog index would after a site change), an offline rescan re-opens it with the diff "price $19 → $24".

import { expect, test } from './support/e2e-test';
import { expectJobEnds, startJob } from './support/job-panel';
import { apiWrite } from './support/listing-table';
import { execute, queryOne } from './support/test-database';

const COLLECTION = 'beach-christmas-cards';
const HANDLE = 'magic-of-christmas-santas-sleigh-light-up-pop-up-card-and-tropical-holiday-sentiment-set';
const SKU = 'VB16361';
const TITLE = "Magic of Christmas Santa's Sleigh Light-Up Pop-Up Card and Tropical Holiday Sentiment Set";

test('Done hides the product; a price change found by an offline rescan re-opens it with the diff', async ({ page }) => {
  expect(queryOne<{ price: number }>('SELECT price FROM products WHERE handle = ?', HANDLE)?.price).toBe(19);
  const titleLink = page.getByRole('link', { name: TITLE, exact: true });
  const productRow = page.getByRole('row').filter({ has: titleLink });

  await page.goto(`/collections/${COLLECTION}?q=${SKU}`);
  await expect(titleLink).toBeVisible();
  const done = apiWrite(page, '/api/signoffs');
  await productRow.getByRole('button', { name: 'Done', exact: true }).click();
  await done;
  await expect(titleLink).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Đang hiện 0 / 27 sản phẩm')).toBeVisible();
  await expect(titleLink).toHaveCount(0);
  await page.goto(`/collections/${COLLECTION}?q=${SKU}&show_done=1`);
  await expect(productRow.getByText(/^Done lúc /)).toBeVisible();

  // The site now sells it at $24; the offline rescan reads the product from the local catalog index.
  expect(execute('UPDATE products SET price = 24.0 WHERE handle = ?', HANDLE)).toBe(1);
  await page.goto(`/collections/${COLLECTION}?q=${SKU}`);
  const job = await startJob(page, 'Kiểm tra offline (dùng dữ liệu đã đọc)');
  await expectJobEnds(job, 'Hoàn tất');

  await expect(titleLink).toBeVisible(); // the page refreshed: no longer Done, listed again
  await expect(productRow.getByText(/^Done lúc /)).toHaveCount(0);
  await expect(productRow).toContainText('price $19 → $24');
  expect(queryOne<{ reopened_at: string | null }>('SELECT reopened_at FROM signoffs WHERE sku = ?', SKU)?.reopened_at).toBeTruthy();

  await page.goto('/');
  const reopened = page.getByRole('region', { name: /Done bị mở lại vì dữ liệu đổi/ });
  await expect(reopened.getByRole('listitem').filter({ has: page.getByRole('link', { name: TITLE, exact: true }) })).toContainText('price $19 → $24');
});
