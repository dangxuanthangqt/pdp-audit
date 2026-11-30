// Port of tests/test_live_grid.py: collection pages render their grid from Constructor.io; the scan must list
// what a visitor actually sees.
import { expect, it } from 'vitest';
import { nowIso } from '@/lib/db/time';
import { FakeOdoo, ODOO, shopProduct as product } from '../../helpers/builders';
import { one, openMemoryDb } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { JS_EXTRA, makeSf, PAGE, PAGE_NO_GRID } from './scan-storefront-fakes';

const T = 'tests/test_live_grid.py::';
const htmlParse = () => portedModule('lib/fetch/html-parse.ts');
const scan = () => portedModule('lib/scan/scan-collection.ts');
const rows = async (conn: ReturnType<typeof openMemoryDb>, h: string) => (await portedModule('lib/scan/product-store.ts')).collectionRows(conn, h);
const filters = async (over = {}) => ({ ...(await portedModule('lib/views/filters.ts')).DEFAULT_FILTERS, ...over });

async function conn_() {
  const conn = openMemoryDb();
  await (await portedModule('lib/scan/odoo-load.ts')).loadOdoo(conn, new FakeOdoo(ODOO));
  return conn;
}

it(`[py:${T}test_parse_grid_config_and_handle]`, async () => {
  const { parseCollectionGridConfig, constructorHandle } = await htmlParse();
  expect(parseCollectionGridConfig(PAGE)).toEqual({ constructor_id: 'holiday-savings', enabled: true, key: 'key_TEST123' });
  expect(parseCollectionGridConfig(PAGE_NO_GRID).constructor_id).toBeNull();
  expect(constructorHandle({ data: { url: '/products/12-days?variant=3' } })).toBe('12-days');
});

it(`[py:${T}test_normalize_product_js_matches_products_json_shape]`, async () => {
  const rec = (await portedModule('lib/fetch/product-normalize.ts')).normalizeProductJs(JS_EXTRA);
  expect(rec.price).toBe(69.0);
  expect(rec.compare_at_price).toBeNull();
  expect(rec.sku).toBe('LP1');
  expect(rec.image_urls).toEqual(['https://cdn.shopify.com/a.jpg?v=1', 'https://cdn.shopify.com/b.jpg?v=2']);
  expect(rec.cover_text).toBe('Joy');
  expect(rec.variant_count).toBe(1);
});

it(`[py:${T}test_scan_uses_live_grid_order_and_marks_differences]`, async () => {
  const conn = await conn_();
  const [sf, seen] = await makeSf([product('a', 'VB2'), product('hidden', 'SUB')], { grid: ['extra', 'a'], js: { extra: JS_EXTRA } });
  const s = await (await scan()).scanCollection(conn, sf, 'holiday-card-packs');
  expect(seen.key).toBe('key_TEST123');
  expect(seen.badPaths).toEqual([]);
  expect(s.constructorId).toBe('holiday-savings');
  expect(s.shopifyCount).toBe(2);
  expect(s.products).toBe(3);
  expect(s.gridOnly).toEqual(['extra']);
  expect(s.shopifyOnly).toEqual(['hidden']);
  const r = await rows(conn, 'holiday-card-packs');
  expect(r.map((x) => [x.handle, x.membership])).toEqual([['extra', 'grid_only'], ['a', 'both'], ['hidden', 'shopify_only']]);
  expect(r[0]!.price).toBe(69.0);
  expect(r[0]!.odoo!.sku).toBe('LP1');
  const col = one(conn, "SELECT * FROM collections WHERE handle='holiday-card-packs'")!;
  expect([col.grid_count, col.shopify_count, col.grid_error]).toEqual([2, 2, null]);

  const { collectionView } = await portedModule('lib/views/collection-view.ts');
  const v = collectionView(conn, 'holiday-card-packs', await filters());
  expect([v.grid_only, v.shopify_only]).toEqual([1, 1]);
  expect(v.products[0]!.membership_note!.startsWith('Shown on the live collection page')).toBe(true);
  const only = collectionView(conn, 'holiday-card-packs', await filters({ listing: 'shopify_only' }));
  expect(only.products.map((p) => p.handle)).toEqual(['hidden']);
});

it(`[py:${T}test_season_list_refresh_reads_only_the_live_grid]`, async () => {
  // 2026-11-20: lovepop.com rate-limits the bulk products.json pages, so the season refresh skips the Shopify list.
  const conn = await conn_();
  const [sf, seen] = await makeSf([product('a', 'VB2')], { grid: ['extra', 'a'], js: { extra: JS_EXTRA } });
  sf.collectionProducts = () => { throw new Error('AssertionError: Shopify list must not be read'); };
  const { normalizeProductJs } = await portedModule('lib/fetch/product-normalize.ts');
  (await portedModule('lib/scan/product-store.ts')).upsertProductJson(conn, normalizeProductJs({ ...JS_EXTRA, handle: 'a' }), nowIso());
  const [s, recs] = await (await portedModule('lib/scan/members.ts')).refreshMembers(conn, sf, 'holiday-card-packs', { fresh: false, shopify: false });
  expect(recs.map((r) => r.handle)).toEqual(['extra', 'a']);
  expect(s.gridOnly).toEqual([]);
  expect((await rows(conn, 'holiday-card-packs')).map((r) => r.membership)).toEqual(['grid', 'grid']);
  expect(seen.badPaths).toEqual([]); // Python asserts the path inside the Constructor.io handler on every call
});

it(`[py:${T}test_season_list_refresh_without_grid_falls_back_to_shopify]`, async () => {
  const conn = await conn_();
  const [sf, seen] = await makeSf([product('a', 'VB2')], { page: PAGE_NO_GRID });
  const [s, recs] = await (await portedModule('lib/scan/members.ts')).refreshMembers(conn, sf, 'c', { fresh: false, shopify: false });
  expect(recs.map((r) => r.handle)).toEqual(['a']);
  expect(s.shopifyCount).toBe(1);
  expect(seen.badPaths).toEqual([]); // Python asserts the path inside the Constructor.io handler on every call
});

it(`[py:${T}test_page_without_constructor_grid_uses_shopify_list]`, async () => {
  const conn = await conn_();
  const [sf, seen] = await makeSf([product('a', 'VB2')], { page: PAGE_NO_GRID });
  const s = await (await scan()).scanCollection(conn, sf, 'c');
  expect(s.constructorId).toBeNull();
  expect(s.gridError).toBeNull();
  expect((await rows(conn, 'c')).map((r) => r.membership)).toEqual(['shopify']);
  expect(seen.badPaths).toEqual([]); // Python asserts the path inside the Constructor.io handler on every call
});

it(`[py:${T}test_constructor_failure_falls_back_with_reason]`, async () => {
  const conn = await conn_();
  const [sf, seen] = await makeSf([product('a', 'VB2')], { grid: [], gridStatus: 500 });
  const s = await (await scan()).scanCollection(conn, sf, 'c');
  expect(s.gridError).toBeTruthy();
  expect(s.gridError).toContain('Constructor');
  expect((await rows(conn, 'c')).map((r) => r.handle)).toEqual(['a']);
  expect(seen.badPaths).toEqual([]); // Python asserts the path inside the Constructor.io handler on every call
});

it(`[py:${T}test_grid_product_that_cannot_be_read_is_reported]`, async () => {
  const conn = await conn_();
  const [sf, seen] = await makeSf([product('a', 'VB2')], { grid: ['gone', 'a'], js: {} });
  const s = await (await scan()).scanCollection(conn, sf, 'c');
  expect(s.htmlErrors.some((e) => e.startsWith('gone:'))).toBe(true);
  expect((await rows(conn, 'c')).map((r) => r.handle)).toEqual(['a']);
  expect(seen.badPaths).toEqual([]); // Python asserts the path inside the Constructor.io handler on every call
});
