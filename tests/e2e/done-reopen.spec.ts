// Requirement E2E 4 on beach-christmas-cards: Done hides the product; its price then changes in the test database (as
// the catalog index would after a site change), a re-check re-opens it with the diff "price $19 → $24".

import { expect, test } from './support/e2e-test';
import { JOB_TIMEOUT_MS } from './support/job-panel';
import { apiWrite } from './support/listing-table';
import { execute, queryOne } from './support/test-database';

const COLLECTION = 'beach-christmas-cards';
const HANDLE = 'magic-of-christmas-santas-sleigh-light-up-pop-up-card-and-tropical-holiday-sentiment-set';
const SKU = 'VB16361';
const TITLE = "Magic of Christmas Santa's Sleigh Light-Up Pop-Up Card and Tropical Holiday Sentiment Set";

test('Done hides the product; a price change found by a re-check re-opens it with the diff', async ({ page, request }) => {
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

  // The site now sells it at $24 (as the catalog index would show it): a `check` job grades the stored products again and re-opens it.
  // No button runs that job and the stub storefront serves no pages, so the job is queued the way the page does, from the page.
  expect(execute('UPDATE products SET price = 24.0 WHERE handle = ?', HANDLE)).toBe(1);
  await page.goto(`/collections/${COLLECTION}?q=${SKU}`);
  const queued = await page.evaluate(async (handle) => {
    const res = await fetch('/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'check', payload: { handle } }) });
    return { status: res.status, body: (await res.json()) as { job: { id: number } } };
  }, COLLECTION);
  expect(queued.status).toBe(202);
  await expect.poll(async () => {
    const stored = (await (await request.get(`/api/jobs/${queued.body.job.id}`)).json()) as { status: string; error: string | null };
    return stored.status === 'failed' ? `failed: ${stored.error}` : stored.status;
  }, { timeout: JOB_TIMEOUT_MS }).toBe('done');
  await page.reload();

  await expect(titleLink).toBeVisible(); // no longer Done, listed again
  await expect(productRow.getByText(/^Done lúc /)).toHaveCount(0);
  await expect(productRow).toContainText('price $19 → $24');
  expect(queryOne<{ reopened_at: string | null }>('SELECT reopened_at FROM signoffs WHERE sku = ?', SKU)?.reopened_at).toBeTruthy();

  await page.goto('/');
  const reopened = page.getByRole('region', { name: /Done bị mở lại vì dữ liệu đổi/ });
  await expect(reopened.getByRole('listitem').filter({ has: page.getByRole('link', { name: TITLE, exact: true }) })).toContainText('price $19 → $24');
});
