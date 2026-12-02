// The per-screen guide pages (/guide/<screen>, plan 261201-2156 phases 11–12): the /guide screen map opens all 12 of them,
// each has its "Hướng dẫn: <screen>" title, the "Màn này để làm gì" part and one table of contents, every internal link opens
// a page (and every #anchor exists there), the English version has no Vietnamese left, and an unknown screen answers 404.

import type { Page } from '@playwright/test';
import { GUIDE_SCREEN_SLUGS } from '../../components/features/guide/guide-screen-spec-types';
import { expect, test } from './support/e2e-test';

// Catches Vietnamese with diacritics; a word without them ("Hoa") is caught earlier by the unit test on label samples
// (tests/unit/ui/guide-screens-coverage.test.ts), which is where such text could come from.
const VIETNAMESE = /[^\s]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ][^\s]*/giu;

/** Every link of the page's main content that stays in the app (`/…` or `#…`). */
const internalLinks = (page: Page) =>
  page.getByRole('main').locator('a[href^="/"], a[href^="#"]').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));

test('the /guide screen map opens the 12 guide pages (a Rules tab opens its part of /guide/rules)', async ({ page }) => {
  await page.goto('/guide');
  const map = page.getByRole('region', { name: 'Các màn hình' });
  const hrefs = await map.locator('a[href^="/guide/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
  expect([...new Set(hrefs.map((href) => href.split('#')[0]))].sort()).toEqual(GUIDE_SCREEN_SLUGS.map((slug) => `/guide/${slug}`).sort());
  expect(hrefs.filter((href) => href.startsWith('/guide/rules#')).sort()).toEqual(['/guide/rules#catalog', '/guide/rules#history', '/guide/rules#product-types', '/guide/rules#shared']);
  await expect(map.getByRole('link', { name: /^Mở màn: / })).toHaveCount(12); // 15 entries, 3 opened from another page
  await map.getByRole('link', { name: 'Một collection', exact: true }).click();
  await expect(page).toHaveURL(/\/guide\/collection-detail$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hướng dẫn: Một collection' })).toBeVisible();
});

for (const slug of GUIDE_SCREEN_SLUGS) {
  test(`/guide/${slug}: title, parts, links that open, and English without Vietnamese`, async ({ page, context, run }) => {
    await page.goto(`/guide/${slug}`);
    const main = page.getByRole('main');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Hướng dẫn: \S/);
    await expect(main.getByRole('heading', { level: 2, name: 'Màn này để làm gì' })).toBeVisible();
    await expect(main.getByRole('heading', { level: 2, name: 'Xem thêm' })).toBeVisible();
    await expect(main.getByRole('navigation', { name: 'Mục lục' })).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Hướng dẫn' })).toHaveAttribute('href', '/guide');

    const hrefs = [...new Set(await internalLinks(page))];
    expect(hrefs.length).toBeGreaterThan(3);
    const html = new Map<string, string>([[`/guide/${slug}`, await page.content()]]);
    for (const path of new Set(hrefs.map((href) => href.split('#')[0] || `/guide/${slug}`))) {
      if (html.has(path)) continue;
      const response = await page.request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBeLessThan(400);
      html.set(path, await response.text());
    }
    for (const href of hrefs.filter((h) => h.includes('#'))) {
      const [path = '', id = ''] = href.split('#');
      expect(html.get(path || `/guide/${slug}`), href).toContain(`id="${id}"`);
    }

    await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: run.baseUrl }]);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Guide: \S/);
    expect((await main.innerText()).match(VIETNAMESE) ?? []).toEqual([]);
  });
}

test('an unknown screen answers 404', async ({ page }) => {
  const response = await page.request.get('/guide/khong-co-man-nay');
  expect(response.status()).toBe(404);
});
