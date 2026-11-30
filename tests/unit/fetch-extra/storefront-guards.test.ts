// Storefront boundary guards: handles are validated where they enter the system, quoted where they leave it, and a
// list answer that lacks its key (Python: treated as empty) is reported so a catalog refresh can refuse it.
import { expect, it } from 'vitest';
import { PoliteClient } from '@/lib/fetch/polite-client';
import { collectionHandleFrom, HANDLE_PATTERN, isValidHandle, Storefront } from '@/lib/fetch/storefront';
import { jsonResponse, mockTransport, noSleep, textResponse } from '../../helpers/http-fakes';

const client = (handler: ReturnType<typeof mockTransport>) =>
  new PoliteClient('https://shop.test', { fetch: handler, sleep: noSleep, cacheDir: null, rateLimitLog: null });

it('isValidHandle accepts Shopify-style handles only: letters, digits, "_" and "-", starting with a letter or digit', () => {
  for (const ok of ['holiday-cards', 'a', 'Plushpop_2', '3d-cards', 'x'.repeat(255)]) expect(isValidHandle(ok), ok).toBe(true);
  for (const bad of ['', '-a', '_a', 'a b', 'a/b', 'a%20b', '../x', 'a?b=1', 'a#b', 'a\nb', 'café', 'a.b', 'x'.repeat(256), 'https://evil.test/x', '@evil.test']) {
    expect(isValidHandle(bad), JSON.stringify(bad)).toBe(false);
  }
  expect(isValidHandle(5 as unknown as string)).toBe(false);
  expect(HANDLE_PATTERN.source).toBe('^[A-Za-z0-9][A-Za-z0-9_-]*$');
});

it('collectionHandleFrom returns only valid handles; anything else is "Not a collection URL or handle"', () => {
  expect(collectionHandleFrom('  holiday-cards  ')).toBe('holiday-cards');
  expect(collectionHandleFrom('https://www.lovepop.com/collections/holiday-card-packs?sort_by=price#top')).toBe('holiday-card-packs');
  for (const bad of ['a b', 'a%20b', 'https://www.lovepop.com/collections/a%20b?x=1', '/collections/..%2Fx', 'evil.test@host', '../x', '-x', '']) {
    expect(() => collectionHandleFrom(bad), bad).toThrow(/^Not a collection URL or handle/);
  }
  // the message never carries a newline from the input (log injection)
  expect(() => collectionHandleFrom('a\nFAKE LOG LINE')).toThrow(/^Not a collection URL or handle: [^\n]*$/);
});

it('quotes the handle in every path it builds, so a handle cannot add path segments or a query', async () => {
  const seen: string[] = [];
  const sf = new Storefront(client(mockTransport((_r, url) => (seen.push(url.pathname + url.search), url.pathname.endsWith('.js') ? jsonResponse({ handle: 'h' }) : jsonResponse({ products: [] })))));
  await sf.collectionProducts('a/../b?x=1');
  await sf.pdpHtml('a/../b?x=1', null).catch(() => undefined);
  await sf.productJs('a/b');
  expect(seen[0]).toBe('/collections/a%2F..%2Fb%3Fx%3D1/products.json?limit=250&page=1');
  expect(seen[1]).toBe('/products/a%2F..%2Fb%3Fx%3D1');
  expect(seen[2]).toBe('/products/a%2Fb.js');
  // a normal handle is unchanged (Python parity)
  seen.length = 0;
  await sf.collectionProducts('holiday-cards');
  expect(seen).toEqual(['/collections/holiday-cards/products.json?limit=250&page=1']);
});

it('a list answer without its key is reported as keyMissing; with the key (even empty) it is not', async () => {
  const missing = new Storefront(client(() => jsonResponse({ unexpected: true })));
  expect(await missing.allProducts()).toEqual([]); // Python parity: the plain list stays empty
  expect(await missing.allProductsResult()).toEqual({ items: [], keyMissing: true, pages: 1 });
  expect(await missing.collectionProductsResult('x')).toEqual({ items: [], keyMissing: true, pages: 1 });

  const empty = new Storefront(client(() => jsonResponse({ products: [] })));
  expect(await empty.allProductsResult()).toEqual({ items: [], keyMissing: false, pages: 1 });

  const two = new Storefront(client(mockTransport((_r, url) => {
    const page = Number(url.searchParams.get('page'));
    return jsonResponse(page === 1 ? { products: Array.from({ length: 250 }, (_, i) => ({ handle: `h${i}` })) } : { nothing: 1 });
  })));
  const r = await two.allProductsResult();
  expect(r.items.length).toBe(250);
  expect(r).toMatchObject({ keyMissing: true, pages: 2 }); // a later page that loses the key is flagged too
});

it('an answer that is HTML or malformed is still a FetchError, never an empty list', async () => {
  const html = new Storefront(client(() => textResponse('<html>maintenance</html>')));
  await expect(html.allProductsResult()).rejects.toThrow(/Unexpected|valid JSON|JSON/i);
});
