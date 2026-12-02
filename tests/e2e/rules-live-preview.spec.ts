// "Try on real products" on the profile edit page (plan 261202-2229 phase 03) on the E2E database. Read only: the preview and
// the form's own check store nothing, and the page is left without saving.
//   1. type-a-price   the block opens on the sample of the profile; typing a new price asks ONCE after the pause (not per
//                     keystroke) and the rows that change are marked "Đổi"; axe on the filled block; no sideways scroll at 375 px

import { expect, test } from './support/e2e-test';
import { seriousViolations, noSidewaysScroll } from './support/rules-import-page';
import { openEdit, ownNonLicense } from './support/rules-profile-page';

test('type-a-price: the sample shows at once, a typed price asks once after the pause and marks the rows that change "Đổi"', async ({ page }) => {
  await openEdit(page, 'lovepop-card');
  const preview = page.getByRole('region', { name: 'Thử trên sản phẩm thật' });
  const status = preview.getByRole('status');
  await expect(status).toHaveText(/^Đã thử \d+ trong \d+ sản phẩm của loại này: chưa sản phẩm nào đổi kết quả\.$/);
  await expect(preview.getByRole('table')).toBeVisible();
  await expect(preview.getByText('Đổi', { exact: true })).toHaveCount(0);

  const asked: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/rules/preview') asked.push(r.postData() ?? '');
  });
  const box = ownNonLicense(page);
  await box.fill('');
  await box.pressSequentially('99', { delay: 60 });

  await expect(status).toHaveText(/^Đã thử \d+ trong \d+ sản phẩm của loại này: [1-9]\d* sản phẩm đổi kết quả\.$/);
  const changed = preview.getByRole('row').filter({ has: page.getByText('Đổi', { exact: true }) });
  await expect(changed.first()).toBeVisible();
  expect(asked).toHaveLength(1);
  expect((JSON.parse(asked[0]!) as { value: { price: { prices: { non_license: unknown } } } }).value.price.prices.non_license).toBe(99);

  expect(await seriousViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(preview.getByRole('table')).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
});
