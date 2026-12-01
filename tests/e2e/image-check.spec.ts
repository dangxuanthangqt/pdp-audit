// Requirement E2E 7 on advent-countdown-calendars: "Chuẩn bị" downloads the images from the https CDN stub into the
// AI queue; a broken results file is refused as a whole with every problem listed and nothing stored; the valid file
// is imported and its verdicts show on the product page.

import { expect, test } from './support/e2e-test';
import { brokenResults, IMAGES_PER_PRODUCT, pointImagesAtCdnStub, readManifest, validResults, writeResultsFile } from './support/image-check-batch';
import { JOB_TIMEOUT_MS } from './support/job-panel';
import { dashboardReadModel } from './support/read-models';
import { stubRequests } from './support/stub-control';
import { queryAll } from './support/test-database';

const COLLECTION = 'advent-countdown-calendars';
const BATCH_SIZE = 3;

// The product pages and listings now show images from the stub's self-signed https origin.
test.use({ ignoreHTTPSErrors: true });

test('prepare with the CDN stub, refuse a broken results file, import the valid one', async ({ page, run }) => {
  pointImagesAtCdnStub(COLLECTION);
  const stubBefore = (await stubRequests(run)).length;
  const step = (n: number) => page.getByRole('region', { name: new RegExp(`^Bước ${n}/3`) });

  await page.goto(`/image-check?collection=${COLLECTION}`);
  // The button shows the option's label, built the way the page builds it, from the same read model the page loads.
  const shown = (await dashboardReadModel()).collections.find((c) => c.handle === COLLECTION);
  expect(shown, `${COLLECTION} is on the dashboard read model`).toBeTruthy();
  await expect(page.getByRole('combobox', { name: 'Collection', exact: true })).toHaveText(`${shown!.title} (${COLLECTION}) · ${shown!.products} sản phẩm`);
  await page.getByRole('textbox', { name: 'Tối đa (để trống = hết)' }).fill(String(BATCH_SIZE));
  await step(1).getByRole('button', { name: 'Chuẩn bị' }).click();
  await expect(step(1).getByRole('status')).toHaveText(/^Hoàn tất/, { timeout: JOB_TIMEOUT_MS });

  const manifest = readManifest(COLLECTION);
  expect(manifest.products).toHaveLength(BATCH_SIZE);
  for (const p of manifest.products) {
    expect(p.image_errors, p.handle).toEqual([]);
    expect(p.images, p.handle).toHaveLength(IMAGES_PER_PRODUCT);
  }
  const downloads = (await stubRequests(run)).slice(stubBefore).filter((r) => r.server === 'https');
  expect(downloads.map((r) => `${r.status} ${r.path}`).sort()).toEqual(manifest.products.flatMap((p) =>
    [1, 2].map((n) => `200 /cdn/${p.handle}/0${n}.png?width=600`)).sort());

  const handles = manifest.products.map((p) => p.handle);
  const storedBefore = queryAll('SELECT * FROM image_checks WHERE handle IN (?, ?, ?) ORDER BY handle', ...handles);
  const broken = brokenResults(manifest.products);
  writeResultsFile(COLLECTION, broken.payload);
  await page.reload();
  await step(3).getByRole('button', { name: 'Nhập kết quả' }).click();
  await expect(step(3).getByRole('status')).toHaveText(/^Thất bại/, { timeout: JOB_TIMEOUT_MS });
  const refusal = step(3).getByRole('alert');
  await expect(refusal).toContainText('file bị từ chối cả file, chưa có kết quả nào được lưu');
  const problems = refusal.getByRole('list', { name: 'Các lỗi của file kết quả' }).locator('ul > li');
  await expect(problems).toHaveText(broken.problems);
  expect(queryAll('SELECT * FROM image_checks WHERE handle IN (?, ?, ?) ORDER BY handle', ...handles)).toEqual(storedBefore);

  writeResultsFile(COLLECTION, validResults(manifest.products));
  await page.reload();
  await step(3).getByRole('button', { name: 'Nhập kết quả' }).click();
  await expect(step(3).getByRole('status')).toHaveText(/^Hoàn tất/, { timeout: JOB_TIMEOUT_MS });
  const outcome = step(3).getByLabel('Kết quả nhập'); // <dl>: Đã nhập, Đạt, Lỗi, Kiểm thủ công
  const fact = (label: string) => outcome.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd[1]');
  await expect(fact('Đã nhập')).toHaveText(String(BATCH_SIZE));
  await expect(fact('Lỗi')).toHaveText('1');
  await expect(fact('Đạt')).toHaveText(String(BATCH_SIZE - 1));

  const [failed, passed] = manifest.products;
  await page.goto(`/products/${failed!.handle}`);
  const slot = page.getByRole('region', { name: 'Đúng/Sai ảnh' });
  await expect(slot).toContainText(`E2E: the pictured subject is not the one in the title (${failed!.handle})`);
  await expect(slot).toContainText('E2E: the card shows a different subject');
  await page.goto(`/products/${passed!.handle}`);
  await expect(page.getByRole('region', { name: 'Đúng/Sai ảnh' })).not.toContainText('chưa có kết quả kiểm tra ảnh');
});
