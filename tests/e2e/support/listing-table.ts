// Helpers for the product listing (collection and season pages). The table is virtualised: only the rows near the
// scroll position are in the DOM, each with its `aria-rowindex`, so reading the whole order means scrolling through it.

import type { Locator, Page, Response } from '@playwright/test';
import { expect } from './e2e-test';

/** The scrollable listing of a collection page ("Sản phẩm của collection <title> (cuộn để xem thêm)"). */
export const listingRegion = (page: Page, title: string): Locator =>
  page.getByRole('region', { name: `Sản phẩm của collection ${title} (cuộn để xem thêm)` });

/** Product handles in the order the table shows them, read while scrolling the region from top to bottom. */
export async function productOrderInTable(region: Locator): Promise<string[]> {
  const byRow = new Map<number, string>();
  const collect = async () => {
    const rows = await region.locator('tr[data-row]').evaluateAll((trs) =>
      trs.map((tr) => [Number(tr.getAttribute('aria-rowindex')), tr.querySelector('a[href^="/products/"]')?.getAttribute('href') ?? ''] as const));
    for (const [index, href] of rows) if (href) byRow.set(index, decodeURIComponent(href.slice('/products/'.length)));
    return Math.max(0, ...rows.map(([index]) => index));
  };
  const lastRow = Number(await region.getByRole('table').getAttribute('aria-rowcount'));
  let seen = await collect();
  while (seen < lastRow) {
    const before = seen;
    await region.evaluate((el) => el.scrollBy(0, el.clientHeight / 2));
    await expect.poll(async () => (seen = await collect()), { message: 'the listing renders the next rows after a scroll' }).toBeGreaterThan(before);
  }
  return [...byRow.entries()].sort(([a], [b]) => a - b).map(([, handle]) => handle);
}

/** Untick "Thu gọn các dòng đạt" so every check row of every product is listed (the choice is kept per browser). */
export async function showPassingRows(page: Page): Promise<void> {
  const collapse = page.getByRole('checkbox', { name: 'Thu gọn các dòng đạt' });
  await collapse.uncheck();
  await expect(collapse).not.toBeChecked();
}

/** Resolves with the first successful non-GET response of an API path (e.g. "/api/reviews"). */
export const apiWrite = (page: Page, path: string): Promise<Response> =>
  page.waitForResponse((r) => new URL(r.url()).pathname === path && r.request().method() !== 'GET' && r.ok());
