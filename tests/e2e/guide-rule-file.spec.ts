// /guide/rule-file, how to write the rules file (rule import and editing, phase 09). Read only: nothing here changes the
// rules (the one import goes as far as the review and is discarded).
//   1. downloads   the two examples, the current rules and the schema arrive as real files with the right content
//   2. mistakes    15 listed, each with the sentence the app shows; a file opens; its download is the served file
//   3. the way in  from /rules/import (the "Cách viết tệp" button) and from /guide
//   4. English     the English cookie gives an English page with no Vietnamese left
//   5. axe + 375   the page, also with every file open, has nothing serious; no sideways scroll at 375 px
//   6. the screen  the minimal example, downloaded from the page, is accepted by /rules/import up to the review
// Static page: reads no database. Sorts before the rules-* specs (it writes nothing).

import type { Download } from '@playwright/test';
import { expect, test } from './support/e2e-test';
import { awaitImpact, IMPACT_SPEC_TIMEOUT_MS, json, noSidewaysScroll, seriousViolations, step } from './support/rules-import-page';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

const textOf = async (download: Download): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
};
const downloadOf = async (page: import('@playwright/test').Page, name: string | RegExp): Promise<{ name: string; text: string }> => {
  const waiting = page.waitForEvent('download');
  await page.getByRole('link', { name }).first().click();
  const download = await waiting;
  return { name: download.suggestedFilename(), text: await textOf(download) };
};
type RulesFile = { format: string; scope: string; units: { unit: string; kind: string }[] };

test('downloads: the two examples, the current rules and the schema arrive as real files', async ({ page, request }) => {
  await page.goto('/guide/rule-file');
  await expect(page.getByRole('heading', { level: 1, name: 'Viết tệp quy tắc' })).toBeVisible();

  const minimal = await downloadOf(page, 'Tải mẫu tối thiểu');
  expect(minimal.name).toBe('pdp-audit-rules-example-minimal.json');
  const small = JSON.parse(minimal.text) as RulesFile;
  expect([small.format, small.scope, small.units.map((u) => u.unit)]).toEqual(['pdp-audit-rules', 'partial', ['product-types/example-card']]);

  const every = await downloadOf(page, 'Tải mẫu đủ mọi kiểu');
  expect(every.name).toBe('pdp-audit-rules-example-every-kind.json');
  const all = JSON.parse(every.text) as RulesFile;
  expect(all.units).toHaveLength(9);
  expect(all.units.every((u) => u.kind === 'product-type' && u.unit.startsWith('product-types/example-'))).toBe(true);

  const current = JSON.parse((await downloadOf(page, 'Tải bộ quy tắc hiện tại')).text) as RulesFile;
  expect(current.scope).toBe('full');
  expect(current.units.filter((u) => u.unit.startsWith('shared/'))).toHaveLength(8);

  const schema = JSON.parse((await downloadOf(page, 'Tải lược đồ')).text) as { $id: string };
  expect(schema.$id).toContain('pdp-audit-rules');

  // The static files are served as JSON, byte for byte what the page shows.
  const served = await request.get('/rule-examples/minimal.json');
  expect(served.status()).toBe(200);
  expect(served.headers()['content-type']).toContain('application/json');
  expect(await served.text()).toBe(minimal.text);
  expect((await request.get('/rule-examples/errors/not-there.json')).status()).toBe(404);
});

test('mistakes: 15 of them, each with the sentence the app shows; a file opens and its download is the served file', async ({ page, request }) => {
  await page.goto('/guide/rule-file');
  const mistakes = page.getByRole('region', { name: 'Lỗi thường gặp' });
  await expect(mistakes.getByRole('heading', { level: 4 })).toHaveCount(15);
  await expect(mistakes.getByRole('heading', { level: 3 })).toHaveCount(4);

  const item = (name: string) => mistakes.getByRole('heading', { level: 4, name }).locator('xpath=ancestor::li[1]');
  await expect(item('Gõ sai tên trường')).toContainText('Có trường lạ: "prise". Xóa đi hoặc sửa lại tên cho đúng.');
  await expect(item('Gõ sai tên trường')).toContainText('product-types/example-card: Unrecognized key: "prise"');
  await expect(item('Tệp không phải JSON hợp lệ')).toContainText('Tệp không đúng dạng tệp quy tắc, hoặc có mục bị lặp hay mâu thuẫn.');
  await expect(item('Tệp full thiếu nhóm chung')).toContainText('shared/seasons: a full rules file must hold every shared unit');
  await expect(item('Giá viết thành chữ')).toContainText('Giá phải là số (ví dụ 12.99)');

  await item('Gõ sai tên trường').getByText('Xem tệp', { exact: true }).click();
  await expect(item('Gõ sai tên trường').getByRole('region', { name: 'Tệp lỗi: Gõ sai tên trường' })).toContainText('"prise"');

  const file = await downloadOf(page, 'Tải tệp lỗi này: Gõ sai tên trường');
  expect(file.name).toBe('pdp-audit-rules-example-mistake-misspelled-field-name.json');
  expect(file.text).toBe(await (await request.get('/rule-examples/errors/misspelled-field-name.json')).text());
});

test('the way in: the "Cách viết tệp" button of /rules/import and the entry of /guide both open the page', async ({ page }) => {
  await page.goto('/rules/import');
  await page.getByRole('link', { name: 'Cách viết tệp' }).click();
  await expect(page).toHaveURL(/\/guide\/rule-file$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Viết tệp quy tắc' })).toBeVisible();
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(trail.getByRole('link')).toHaveText(['Dashboard', 'Hướng dẫn']);

  await page.goto('/guide');
  await page.getByRole('region', { name: 'Làm việc hằng ngày' }).getByRole('link', { name: 'Cách viết tệp' }).click();
  await expect(page).toHaveURL(/\/guide\/rule-file$/);

  const toc = page.getByRole('main').getByRole('navigation', { name: 'Mục lục' });
  await expect(toc.getByRole('link')).toHaveText(['Tệp trông thế nào', 'Hồ sơ sản phẩm', 'Cách tính giá', 'Cấu hình chung', 'Lỗi thường gặp', 'Tải tệp', 'Từ tệp đến quy tắc']);
  await toc.getByRole('link', { name: 'Lỗi thường gặp' }).click();
  await expect(page).toHaveURL(/#mistakes$/);
});

test('with the English cookie the page is in English, with no Vietnamese left in it', async ({ page, context, run }) => {
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: run.baseUrl }]);
  await page.goto('/guide/rule-file');
  await expect(page.getByRole('heading', { level: 1, name: 'Writing the rules file' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download the minimal example' })).toBeVisible();
  const text = await page.getByRole('main').innerText();
  expect(text.match(/[^\s]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ][^\s]*/giu) ?? []).toEqual([]);
});

test('axe finds nothing serious or critical, also with every file open; 375 px has no sideways scroll and the tables scroll inside their region', async ({ page }) => {
  await page.goto('/guide/rule-file');
  await expect(page.getByRole('heading', { level: 1, name: 'Viết tệp quy tắc' })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.locator('details').evaluateAll((all) => all.forEach((d) => d.setAttribute('open', '')));
  expect(await seriousViolations(page)).toEqual([]);

  for (const width of [375, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await noSidewaysScroll(page), `${width} px`).toBe(true);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  const wide = page.getByRole('region', { name: 'Các trường của một hồ sơ sản phẩm' });
  expect(await wide.evaluate((e) => e.scrollWidth > e.clientWidth), 'the profile table scrolls sideways inside its region at 375 px').toBe(true);
  await wide.focus();
  await expect(wide).toBeFocused();
  const links = page.getByRole('main').getByRole('link', { name: /^Tải / });
  for (const link of await links.all()) expect((await link.boundingBox())?.height ?? 0, 'a download is at least 44 px tall on a phone').toBeGreaterThanOrEqual(44);
});

test('the minimal example, downloaded from the page, is accepted by the import screen up to the review (nothing is applied)', async ({ page }) => {
  await page.goto('/guide/rule-file');
  const minimal = await downloadOf(page, 'Tải mẫu tối thiểu');

  await page.goto('/rules/import');
  await page.getByLabel('Tệp quy tắc .json').setInputFiles(json('minimal.json', minimal.text));
  await page.getByRole('button', { name: 'Kiểm tra tệp' }).click();
  await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
  await expect(page.getByText('product-types/example-card').first()).toBeVisible();
  await awaitImpact(page);

  // Leave nothing open on the server: discard the file. The rules stay as they were.
  await page.getByRole('button', { name: 'Bỏ tệp này' }).click();
  await expect(step(page, 1)).toContainText('Chưa chọn tệp');
});
