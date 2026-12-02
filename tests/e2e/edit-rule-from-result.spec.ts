// "Sửa quy tắc này" on the result pages (rule editing usability, phase 02). READ ONLY: it only follows links and opens forms.
//   1. product-detail   a FAIL price row → its chip → the profile's edit form with the price box focused; a shared place under "Chỗ khác"
//   2. collection       the same chip in the collection's product table

import type { Page } from '@playwright/test';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { expect, test } from './support/e2e-test';
import { collectionReadModel } from './support/read-models';
import { seriousViolations } from './support/rules-import-page';
import { queryOne } from './support/test-database';

const COLLECTION = 'holiday-card-packs';

/** The `data-field` of the box around the control that has the focus (the form's own field template, set by the page from `?field=`). */
const focusedField = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.closest('[data-field]')?.getAttribute('data-field') ?? '');

test('product-detail: a failing price → "Sửa quy tắc này" → the profile form with the price focused; "Chỗ khác" opens a shared place', async ({ page }) => {
  const failing = queryOne<{ handle: string; configuration: string }>(
    `SELECT c.handle, o.configuration FROM check_results c JOIN products p ON p.handle = c.handle JOIN odoo_products o ON o.sku = p.sku
     WHERE c.check_item = 'price' AND c.status = 'FAIL' AND o.configuration <> '' ORDER BY c.handle LIMIT 1`,
  );
  if (!failing) throw new Error('the test database has no FAIL price row');
  const slug = productTypeSlug(failing.configuration);

  await page.goto(`/products/${encodeURIComponent(failing.handle)}`);
  const priceRow = page.getByRole('table', { name: /^Các check của / }).getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Price', exact: true }) });
  await expect(priceRow).toBeVisible();

  const chip = priceRow.getByRole('link', { name: `Sửa quy tắc này: Giá của ${failing.configuration}` });
  await expect(chip).toHaveText('Sửa quy tắc này');
  await expect(chip).toHaveAttribute('href', `/rules/product-types/${slug}/edit?field=price`);

  // The other places that price reads sit under a native disclosure in the same cell.
  await priceRow.getByText(/^Chỗ khác \(\d+\)$/).click();
  expect(await seriousViolations(page), 'axe on the product page with the chip and the open disclosure').toEqual([]);
  const shared = priceRow.getByRole('list', { name: 'Các chỗ khác để sửa quy tắc này' }).getByRole('link', { name: 'Ngưỡng chung: SKU cũ' });
  await expect(shared).toHaveAttribute('href', '/rules/shared/thresholds/edit?field=old_sku_max');

  await chip.click();
  await expect(page).toHaveURL(new RegExp(`/rules/product-types/${slug}/edit\\?field=price$`));
  await expect(page.getByRole('form', { name: 'Biểu mẫu hồ sơ sản phẩm' })).toBeVisible();
  await expect.poll(() => focusedField(page), { message: 'the price box of the profile has the focus' }).toMatch(/^price/);

  await page.goBack();
  await priceRow.getByText(/^Chỗ khác \(\d+\)$/).click();
  await priceRow.getByRole('link', { name: 'Ngưỡng chung: SKU cũ' }).click();
  await expect(page).toHaveURL(/\/rules\/shared\/thresholds\/edit\?field=old_sku_max$/);
  await expect(page.getByRole('form', { name: 'Biểu mẫu cấu hình chung' })).toBeVisible();
  await expect.poll(() => focusedField(page), { message: 'the "old SKU" number has the focus' }).toBe('old_sku_max');
});

test('collection: the chip of a price that needs a person is in the product table and opens the profile form', async ({ page, request }) => {
  const view = await collectionReadModel(request, COLLECTION);
  const wanted = view.products.find((p) => p.sku && p.configuration && p.rows.some((r) => r.item === 'price' && ['FAIL', 'MANUAL', 'NO_REFERENCE'].includes(r.status)));
  if (!wanted) throw new Error(`no product of ${COLLECTION} has a price that needs a person`);
  const slug = productTypeSlug(wanted.configuration);

  await page.goto(`/collections/${COLLECTION}?q=${encodeURIComponent(wanted.sku)}`);
  await expect(page.getByText('Đang hiện 1 / 63 sản phẩm')).toBeVisible();
  const chip = page.getByRole('link', { name: `Sửa quy tắc này: Giá của ${wanted.configuration}` });
  await expect(chip.first()).toBeVisible();
  expect(await seriousViolations(page), 'axe on the collection page with chips').toEqual([]);
  await chip.first().click();
  await expect(page).toHaveURL(new RegExp(`/rules/product-types/${slug}/edit\\?field=price$`));
  await expect.poll(() => focusedField(page)).toMatch(/^price/);
});
