// Catalog refresh guard (follow-up group C: a missing `products` key or 0 products is a failed refresh that leaves
// catalog_refreshed_at alone), Odoo rows in file order, Python-like stored JSON text and the skip of an unreadable
// Shopify list item.
import { describe, expect, it } from 'vitest';
import { PoliteClient } from '@/lib/fetch/polite-client';
import { Storefront } from '@/lib/fetch/storefront';
import { CatalogRefreshFailed, refreshCatalog } from '@/lib/scan/catalog';
import { readCatalogInput } from '@/lib/scan/catalog-input';
import { refreshMembers } from '@/lib/scan/members';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { productRow, upsertProductJson } from '@/lib/scan/product-store';
import { FakeOdoo, shopProduct } from '../../helpers/builders';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';
import { all, getMeta, one, openMemoryDb, scalar, setMeta } from '../../helpers/memory-db';

const OLD = '2026-11-01T08:00:00';

function shop(answer: (url: URL) => Response) {
  const client = new PoliteClient('https://shop.test', { fetch: mockTransport((_r, url) => answer(url)), sleep: noSleep, cacheDir: null, rateLimitLog: null, maxRetries: 0 });
  return new Storefront(client, new PoliteClient('https://cio.test', { fetch: () => statusResponse(500), sleep: noSleep, cacheDir: null, rateLimitLog: null, maxRetries: 0 }));
}

describe('refreshCatalog guard', () => {
  it.each([
    ['an answer without the products key', () => jsonResponse({})],
    ['an answer with products: null', () => jsonResponse({ products: null })],
    ['0 products', () => jsonResponse({ products: [] })],
  ])('%s is a failed refresh: nothing stored, catalog_refreshed_at kept', async (_what, answer) => {
    const conn = openMemoryDb();
    setMeta(conn, 'catalog_refreshed_at', OLD);
    setMeta(conn, 'catalog_count', '8257');
    await expect(refreshCatalog(conn, shop(answer))).rejects.toBeInstanceOf(CatalogRefreshFailed);
    expect(getMeta(conn, 'catalog_refreshed_at')).toBe(OLD);
    expect(getMeta(conn, 'catalog_count')).toBe('8257');
    expect(scalar(conn, 'SELECT COUNT(*) FROM products')).toBe(0);
  });

  it('a real list advances the marker and stores every product; an unreadable item is skipped and reported', async () => {
    const conn = openMemoryDb();
    setMeta(conn, 'catalog_refreshed_at', OLD);
    const items = [shopProduct('a', 'LP1'), { handle: 'bad', variants: [{ price: 'abc' }] }, shopProduct('b', 'LP2')];
    const res = await refreshCatalog(conn, shop(() => jsonResponse({ products: items })));
    expect(res.products).toBe(3);
    expect(res.skipped).toEqual([expect.stringMatching(/^bad: /)]);
    expect(getMeta(conn, 'catalog_refreshed_at')).toBe(res.refreshed_at);
    expect(all(conn, 'SELECT handle FROM products ORDER BY rowid').map((r) => r.handle)).toEqual(['a', 'b']);
  });
});

describe('Odoo rows and product rows', () => {
  it('loads Odoo rows in file order (rowid order = the order of the export rows)', async () => {
    const conn = openMemoryDb();
    const order = ['ZZ9', 'AA1', 'MM5', 'BB2', 'LP10'];
    await loadOdoo(conn, new FakeOdoo(Object.fromEntries(order.map((sku) => [sku, { sku, product_configuration: 'Lovepop Card', retail_price: 13.5 }]))));
    expect(all(conn, 'SELECT sku FROM odoo_products ORDER BY rowid').map((r) => r.sku)).toEqual(order);
    expect([...readCatalogInput(conn).odoo.keys()]).toEqual(order);
    expect(JSON.parse(one(conn, "SELECT data_types FROM odoo_products WHERE sku='ZZ9'")!.data_types as string)).toMatchObject({ retail_price: 'float' });
    expect(one(conn, "SELECT data FROM odoo_products WHERE sku='ZZ9'")!.data).toBe('{"sku": "ZZ9", "product_configuration": "Lovepop Card", "retail_price": 13.5}');
  });

  it('writes list columns as Python json.dumps text and keeps shopify_updated_at when the .js record has none', () => {
    const conn = openMemoryDb();
    upsertProductJson(conn, { handle: 'p', sku: 'LP1', tags: ['Noël', 'b'], image_urls: ['u1'], shopify_updated_at: '2026-11-01' }, '2026-11-02T10:00:00');
    upsertProductJson(conn, { handle: 'p', sku: '', tags: [], image_urls: [], shopify_updated_at: null }, '2026-11-03T10:00:00');
    const row = one(conn, "SELECT sku, tags, image_urls, shopify_updated_at, last_seen_at FROM products WHERE handle='p'")!;
    expect(row).toEqual({ sku: null, tags: '[]', image_urls: '[]', shopify_updated_at: '2026-11-01', last_seen_at: '2026-11-03T10:00:00' });
    upsertProductJson(conn, { handle: 'q', tags: ['Noël', 'b'] }, '2026-11-03T10:00:00');
    expect(one(conn, "SELECT tags FROM products WHERE handle='q'")!.tags).toBe('["Noël", "b"]');
    expect(productRow(conn, 'q')).toMatchObject({ tags: ['Noël', 'b'], image_urls: [], metafields: {}, odoo: null });
  });

  it('refreshMembers skips a Shopify list item in a shape it cannot read and reports it', async () => {
    const conn = openMemoryDb();
    const sf = shop((url) => {
      if (url.pathname.startsWith('/collections/c/products.json')) {
        return jsonResponse({ products: url.searchParams.get('page') === '1' ? [shopProduct('a', 'LP1'), { handle: 'odd', variants: [{ price: 'x' }] }] : [] });
      }
      return textResponse('<html></html>');
    });
    const [s, recs] = await refreshMembers(conn, sf, 'c');
    expect(recs.map((r) => r.handle)).toEqual(['a']);
    expect(s.htmlErrors).toEqual([expect.stringMatching(/^odd: .*\(Shopify collection list\)$/)]);
  });
});
