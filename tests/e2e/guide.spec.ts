// The in-app guide (/guide, plan 261201-2156): its four parts, the "Hướng dẫn" nav item, every link it renders opens a real
// page (and every `#anchor` exists there), each workflow step (1 to 5) has exactly one link, the table of contents works at
// phone, tablet and desktop widths (one "Mục lục" at a time), and the English version has no Vietnamese left.
// Links are read from the rendered page, not from guide-sections.ts, so the test sees what the reader clicks.

import { expect, test } from './support/e2e-test';

const PARTS = ['Làm việc hằng ngày', 'Các màn hình', 'Ý nghĩa nhãn', 'Khi gặp sự cố'];

test('guide shows its title, the four parts and a table of contents that jumps to them', async ({ page }) => {
  await page.goto('/guide');
  await expect(page.getByRole('heading', { level: 1, name: 'Hướng dẫn' })).toBeVisible();
  const main = page.getByRole('main');
  for (const name of PARTS) {
    await expect(main.getByRole('region', { name })).toBeVisible();
    await expect(main.getByRole('heading', { level: 2, name })).toBeVisible();
  }
  const toc = main.getByRole('navigation', { name: 'Mục lục' });
  await expect(toc).toHaveCount(1);
  await expect(toc.getByRole('link')).toHaveText(PARTS);
  await toc.getByRole('link', { name: 'Khi gặp sự cố' }).click();
  await expect(page).toHaveURL(/#troubleshooting$/);
  await expect(main.getByRole('heading', { level: 2, name: 'Khi gặp sự cố' })).toBeInViewport();
});

// Below xl the table of contents is a row of chips at the top (390: phone with the sticky top bar; 1024: sidebar shown).
for (const width of [390, 1024]) {
  test(`at ${width}px there is one table of contents, with the four parts, and a click lands on the part`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/guide');
    const main = page.getByRole('main');
    const toc = main.getByRole('navigation', { name: 'Mục lục' });
    await expect(toc).toHaveCount(1);
    await expect(toc.getByRole('link')).toHaveText(PARTS);
    await toc.getByRole('link', { name: 'Ý nghĩa nhãn' }).click();
    await expect(page).toHaveURL(/#glossary$/);
    const heading = main.getByRole('heading', { level: 2, name: 'Ý nghĩa nhãn' });
    await expect(heading).toBeInViewport();
    // Not hidden under the 56px sticky top bar (below lg); scroll-mt-20 on Panel leaves room.
    expect((await heading.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual(56);
  });
}

test('the "Hướng dẫn" nav item is last and opens the guide as the current page', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const items = nav.getByRole('list').first().getByRole('link');
  await expect(items.last()).toHaveText('Hướng dẫn');
  await items.last().click();
  await expect(page).toHaveURL(/\/guide$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hướng dẫn' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Hướng dẫn' })).toHaveAttribute('aria-current', 'page');
});

test('every internal link of the guide opens a page, and every #anchor exists on that page', async ({ page }) => {
  await page.goto('/guide');
  const hrefs = await page.getByRole('main').locator('a[href^="/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
  const paths = [...new Set(hrefs.map((href) => href.split('#')[0] ?? ''))];
  expect(paths.length).toBeGreaterThan(10);
  const html = new Map<string, string>();
  for (const path of paths) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBeLessThan(400);
    html.set(path, await response.text());
  }
  const anchored = [...new Set(hrefs.filter((href) => href.includes('#')))];
  expect(anchored.length).toBeGreaterThan(0);
  for (const href of anchored) {
    const [path = '', id = ''] = href.split('#');
    expect(html.get(path), href).toContain(`id="${id}"`);
  }
});

test('the workflow runs from step 1 to step 5 and each step has exactly one link', async ({ page }) => {
  await page.goto('/guide');
  const steps = page.getByRole('region', { name: 'Làm việc hằng ngày' }).locator('li[data-step]');
  await expect(steps).toHaveCount(5);
  await expect(steps.getByRole('heading', { level: 3 })).toHaveText([1, 2, 3, 4, 5].map((n) => new RegExp(`^Bước ${n} · `)));
  for (let i = 0; i < 5; i += 1) await expect(steps.nth(i).getByRole('link'), `step ${i + 1}`).toHaveCount(1);
});

test('with the English cookie the guide is in English, with no Vietnamese left in the page', async ({ page, context, run }) => {
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: run.baseUrl }]);
  await page.goto('/guide');
  await expect(page.getByRole('heading', { level: 1, name: 'Guide' })).toBeVisible();
  const text = await page.getByRole('main').innerText();
  expect(text.match(/[^\s]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ][^\s]*/giu) ?? []).toEqual([]);
});
