// W2: the collection and season listings read their rows in a fixed number of queries (batched by key, not three per
// product), build full product views only for the products of the current page, and send `shown_rows` only when a
// filter narrows the rows (absent = all rows, `shown_rows ?? rows`).
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { collectionView } from '@/lib/views/collection-view';
import { DEFAULT_FILTERS } from '@/lib/views/filters';
import { collectionProducts } from '@/lib/views/product-view';
import { seasonView } from '@/lib/views/season-view';
import { CollectionView } from '@/lib/views/types';
import { insertOdoo } from '../../helpers/builders';
import { exec, openMemoryDb } from '../../helpers/memory-db';

let h: DbHandle;
afterEach(() => closeHandle(h));

/** Collection "big" with `n` products: every one checked (price FAIL for odd ones), a review on every third, an image check on every fourth. */
function bigCollection(n: number): DbHandle {
  h = openMemoryDb();
  exec(h, "INSERT INTO collections(handle, title, last_scanned_at) VALUES('big', 'Big', '2026-11-20T10:00:00')");
  for (let i = 0; i < n; i++) {
    const handle = `p-${i}`;
    const sku = `LP${10000 + i}`;
    exec(h, "INSERT INTO products(handle, sku, title, price, available, image_urls, description_text, last_seen_at) VALUES(?, ?, ?, 19.0, 1, '[\"https://cdn.shopify.com/a.jpg\"]', 'Christmas card', '2026-11-20T09:00:00')", handle, sku, `Christmas Card ${i}`);
    exec(h, "INSERT INTO collection_products(collection, handle, position, source) VALUES('big', ?, ?, 'both')", handle, i);
    insertOdoo(h, sku, 'Lovepop Card', 'Card', 1, { sku, product_configuration: 'Lovepop Card', occasion: 'Christmas' });
    for (const item of ['price', 'name_pattern', 'desc_cover_inside']) {
      const status = item === 'price' && i % 2 ? 'FAIL' : 'PASS';
      exec(h, "INSERT INTO check_results(handle, check_item, status, reason, rule_text, basis, detail, checked_at) VALUES(?, ?, ?, 'r', 'rule', '[\"b\"]', '{\"peer_group\": \"g\"}', '2026-11-20T10:00:00')", handle, item, status);
    }
    if (i % 3 === 0) exec(h, "INSERT INTO reviews(product_key, check_item, review_status, note, updated_at) VALUES(?, 'price', 'NEEDS_FIX', 'n', '2026-11-20T11:00:00')", sku);
    if (i % 4 === 0) exec(h, "INSERT INTO image_checks(handle, result, checked_at) VALUES(?, '{\"status\": \"PASS\", \"summary\": \"ok\", \"checks\": {\"subject_match\": {\"status\": \"PASS\"}}}', '2026-11-20T12:00:00')", handle);
  }
  return h;
}

/** Statements prepared while `fn` runs (drizzle prepares one per query). */
function countStatements<T>(db: DbHandle, fn: () => T): [T, number] {
  const prepare = db.sqlite.prepare.bind(db.sqlite);
  let n = 0;
  (db.sqlite as unknown as { prepare: (sql: string) => unknown }).prepare = (sql: string) => {
    n++;
    return prepare(sql);
  };
  try {
    return [fn(), n];
  } finally {
    (db.sqlite as unknown as { prepare: unknown }).prepare = prepare;
  }
}

describe('collection listing reads', () => {
  it('the number of queries does not grow with the products (30 vs 260)', () => {
    const [small, q30] = countStatements(bigCollection(30), () => collectionView(h, 'big', DEFAULT_FILTERS));
    closeHandle(h);
    const [large, q260] = countStatements(bigCollection(260), () => collectionView(h, 'big', DEFAULT_FILTERS));
    expect(small.total).toBe(30);
    expect(large.total).toBe(260);
    expect(q260).toBe(q30);
    expect(q260).toBeLessThanOrEqual(25);
    expect(() => CollectionView.parse(large)).not.toThrow();
  });

  it('counts cover every product, full views only the page; shown_rows only when a filter narrows the rows', () => {
    bigCollection(260);
    const v = collectionView(h, 'big', DEFAULT_FILTERS);
    expect([v.total, v.shown_count, v.pages, v.products.length, v.with_issues]).toEqual([260, 260, 3, 100, 130]); // odd ones FAIL price
    expect(v.products.map((p) => p.handle).slice(0, 3)).toEqual(['p-0', 'p-1', 'p-2']);
    expect(v.products.every((p) => p.shown_rows === undefined)).toBe(true);
    const priceOnly = collectionView(h, 'big', { ...DEFAULT_FILTERS, area: 'price', status: 'FAIL', page: 2 });
    expect([priceOnly.shown_count, priceOnly.page, priceOnly.products[0]!.handle]).toEqual([130, 2, 'p-201']);
    expect(priceOnly.products[0]!.shown_rows!.map((r) => r.item)).toEqual(['price', 'price_signals', 'odoo_msrp', 'odoo_retail', 'odoo_compare_at']);
    expect(priceOnly.products[0]!.rows.length).toBeGreaterThan(priceOnly.products[0]!.shown_rows!.length);
  });

  it('the full collection products (Excel, Done-all-pass) are read in a fixed number of queries too', () => {
    const [, q30] = countStatements(bigCollection(30), () => collectionProducts(h, 'big'));
    closeHandle(h);
    const [all, q260] = countStatements(bigCollection(260), () => collectionProducts(h, 'big'));
    expect(all).toHaveLength(260);
    expect(q260).toBe(q30);
  });
});

describe('season listing reads', () => {
  it('Part B products are read in a fixed number of queries', () => {
    const cfg = loadSeasonsConfig();
    const [small, q30] = countStatements(bigCollection(30), () => seasonView(h, 'Christmas', DEFAULT_FILTERS, cfg));
    closeHandle(h);
    const [large, q260] = countStatements(bigCollection(260), () => seasonView(h, 'Christmas', DEFAULT_FILTERS, cfg));
    expect([small.total, large.total]).toEqual([30, 260]);
    expect(large.products).toHaveLength(100);
    expect(q260).toBe(q30);
  });
});
