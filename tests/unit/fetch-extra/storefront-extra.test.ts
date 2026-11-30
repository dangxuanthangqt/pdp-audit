// Storefront, Constructor browse and product normalisation beyond the ported pytest cases: URL building, JSON
// validation at the boundary, pagination limits and the separate Constructor client.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { constructorBrowse } from '@/lib/fetch/constructor';
import { FetchError, PoliteClient, RateLimited } from '@/lib/fetch/polite-client';
import { normalizeProduct, normalizeProductJs } from '@/lib/fetch/product-normalize';
import { pyQuote, pyUrlencode } from '@/lib/fetch/py-url';
import { collectionHandleFrom, Storefront } from '@/lib/fetch/storefront';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-storefront-extra-'));
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }));

const client = (base: string, handler: ReturnType<typeof mockTransport>, cacheDir: string | null = null) =>
  new PoliteClient(base, { fetch: handler, sleep: noSleep, cacheDir, rateLimitLog: null });

it('quote and urlencode match urllib.parse', () => {
  expect(pyQuote("café 'x' (1)*!/a")).toBe('caf%C3%A9%20%27x%27%20%281%29%2A%21/a');
  expect(pyQuote('a/b', '')).toBe('a%2Fb');
  expect(pyQuote('A-z_0.9~')).toBe('A-z_0.9~');
  expect(pyUrlencode({ key: 'key_a b', page: 2, num_results_per_page: 100 })).toBe('key=key_a+b&page=2&num_results_per_page=100');
});

it('collectionHandleFrom trims, rejects a URL that is not a collection, and keeps a bare handle', () => {
  expect(collectionHandleFrom('  holiday-cards  ')).toBe('holiday-cards');
  expect(collectionHandleFrom('/collections/a-b/')).toBe('a-b');
  expect(collectionHandleFrom('https://www.lovepop.com/collections/a%20b?x=1')).toBe('a%20b');
  expect(() => collectionHandleFrom('https://www.lovepop.com/products/x')).toThrow('Not a collection URL or handle: https://www.lovepop.com/products/x');
  expect(() => collectionHandleFrom('https://www.lovepop.com')).toThrow('Not a collection URL or handle');
});

it('lists collections and the catalog page by page with limit=250 and reports progress', async () => {
  const paths: string[] = [];
  const sf = new Storefront(client('https://shop.test', mockTransport((req, url) => {
    paths.push(url.pathname + url.search);
    const page = Number(url.searchParams.get('page'));
    const key = url.pathname === '/collections.json' ? 'collections' : 'products';
    return jsonResponse({ [key]: Array.from({ length: page === 1 ? 250 : 1 }, (_, i) => ({ handle: `h${page}-${i}` })) });
  })));
  expect((await sf.collections()).length).toBe(251);
  const progress: [number, number][] = [];
  expect((await sf.allProducts((p, n) => progress.push([p, n]))).length).toBe(251);
  expect(paths).toEqual(['/collections.json?limit=250&page=1', '/collections.json?limit=250&page=2', '/products.json?limit=250&page=1', '/products.json?limit=250&page=2']);
  expect(progress).toEqual([[1, 250], [2, 251]]);
});

it('rejects an answer that is not the expected JSON with a FetchError, not a TypeError deep in the scan', async () => {
  for (const body of ['<html>maintenance</html>', '[]', '{"products": "nope"}', '{"products": [{"title": "no handle"}]}']) {
    const sf = new Storefront(client('https://shop.test', () => textResponse(body)));
    await expect(sf.collectionProducts('x'), body).rejects.toBeInstanceOf(FetchError);
  }
  expect(await new Storefront(client('https://shop.test', () => jsonResponse({}))).collectionProducts('x')).toEqual([]); // key absent = empty
  const js = new Storefront(client('https://shop.test', () => textResponse('[1]')));
  await expect(js.productJs('x')).rejects.toBeInstanceOf(FetchError);
});

it('stops a server that never ends the list instead of looping forever', async () => {
  const sf = new Storefront(client('https://shop.test', () => jsonResponse({ products: Array.from({ length: 250 }, (_, i) => ({ handle: `h${i}` })) })));
  await expect(sf.allProducts()).rejects.toThrow('More than 400 pages');
}, 30_000);

it('quotes handles in .js and collection page paths; PDP and collection HTML use the disk cache by default', async () => {
  const seen: string[] = [];
  const cacheDir = fs.mkdtempSync(path.join(TMP, 'cache-'));
  const sf = new Storefront(client('https://shop.test', mockTransport((_r, url) => (seen.push(url.pathname), url.pathname.endsWith('.js') ? jsonResponse({ handle: 'h' }) : textResponse('<html/>'))), cacheDir));
  await sf.productJs('café card');
  await sf.collectionPageHtml('café');
  await sf.collectionPageHtml('café');
  await sf.pdpHtml('p');
  await sf.pdpHtml('p');
  await sf.pdpHtml('p', null); // null = always fetch
  expect(seen).toEqual(['/products/caf%C3%A9%20card.js', '/collections/caf%C3%A9', '/products/p', '/products/p']);
});

const cioResponse = (results: unknown[] | null, total: number | null) => jsonResponse({ response: { results, total_num_results: total } });

it('Constructor browse follows pages of 100 until total_num_results, with the key from the page', async () => {
  const urls: URL[] = [];
  const cio = client('https://cio.test', mockTransport((_r, url) => {
    urls.push(url);
    const page = Number(url.searchParams.get('page'));
    return cioResponse(Array.from({ length: page === 3 ? 50 : 100 }, (_, i) => ({ data: { url: `/products/p${page}-${i}` } })), 250);
  }));
  const items = await new Storefront(undefined, cio).constructorBrowse('holiday savings', 'key_X1');
  expect(items.length).toBe(250);
  expect(urls.map((u) => u.pathname + u.search)).toEqual([1, 2, 3].map((p) => `/browse/collection_id/holiday%20savings?key=key_X1&page=${p}&num_results_per_page=100`));
});

it('Constructor browse stops on an empty page or a null result list and rejects a body without "response"', async () => {
  expect(await constructorBrowse(client('https://cio.test', () => cioResponse(null, 5)), 'c', 'k')).toEqual([]);
  expect(await constructorBrowse(client('https://cio.test', () => cioResponse([], null)), 'c', 'k')).toEqual([]);
  await expect(constructorBrowse(client('https://cio.test', () => jsonResponse({ results: [] })), 'c', 'k')).rejects.toBeInstanceOf(FetchError);
  await expect(constructorBrowse(client('https://cio.test', () => textResponse('oops')), 'c', 'k')).rejects.toBeInstanceOf(FetchError);
});

it('a 429 from Constructor stops its own client only; the storefront client keeps working', async () => {
  const cio = client('https://cio.test', () => statusResponse(429));
  const sf = new Storefront(client('https://shop.test', () => textResponse('<html/>')), cio);
  await expect(sf.constructorBrowse('c', 'k')).rejects.toBeInstanceOf(RateLimited);
  expect(cio.rateLimited).toBe(true);
  expect(sf.client.rateLimited).toBe(false);
  expect(await sf.collectionPageHtml('x')).toBe('<html/>');
});

it('normalizeProduct reads prices as strings, drops "0.00", strips the SKU and keeps only usable images', () => {
  const rec = normalizeProduct({
    handle: 'h', id: 9, title: null, body_html: null, product_type: '', tags: [], updated_at: null,
    variants: [{ sku: '  VB1 ', price: '19.00', compare_at_price: '0.00', available: 1 }, { sku: 'X', price: '1.00' }],
    images: [{ src: 'https://i/1.jpg' }, { src: '' }, {}, { src: null }],
  });
  expect(rec).toMatchObject({ handle: 'h', shopify_id: 9, sku: 'VB1', title: '', price: 19, compare_at_price: null, available: true,
    variant_count: 2, product_type: '', description_html: '', description_text: '', image_urls: ['https://i/1.jpg'], shopify_updated_at: null });
  expect(normalizeProduct({ handle: 'bare' })).toMatchObject({ sku: null, price: null, available: false, variant_count: 0, tags: [], image_urls: [] });
  expect(normalizeProduct({ handle: 'e', variants: [{ price: '' }] }).price).toBeNull();
});

it('normalizeProductJs reads cents, adds https to image URLs and keeps text prices working', () => {
  const rec = normalizeProductJs({ handle: 'h', id: 1, description: '<p>Cover: A</p>', type: 'T', images: ['//a/1.jpg', 'https://b/2.jpg', '', null],
    variants: [{ sku: 'S', price: 6900, compare_at_price: 8000, available: false }] });
  expect(rec).toMatchObject({ price: 69, compare_at_price: 80, cover_text: 'A', product_type: 'T', available: false, shopify_updated_at: null,
    image_urls: ['https://a/1.jpg', 'https://b/2.jpg'] });
  expect(normalizeProductJs({ handle: 'h', variants: [{ price: '12.50', compare_at_price: 0 }] })).toMatchObject({ price: 12.5, compare_at_price: null });
});

it('a malformed product is rejected with a readable error instead of a half-filled record', () => {
  expect(() => normalizeProduct({ handle: 'h', variants: 'x' })).toThrow(/Unexpected product JSON/);
  expect(() => normalizeProduct({ handle: 'h', variants: [{ price: 'abc' }] })).toThrow(/could not convert string to float/);
  expect(() => normalizeProductJs({ handle: 5 as unknown as string })).toThrow(/Unexpected product \.js JSON/);
});
