// After the copy: which migrated rows do not attach to a product or collection (with the reason), and SKU facts that
// change what a product key means. Nothing is re-keyed (decision 30/11): results and memberships stay keyed by
// handle, reviews / Done by `sku || handle`; this only reports.

import type Database from 'better-sqlite3';

export interface Unmapped {
  table: string;
  key: string;
  reason: string;
}

const PRODUCT_KEY = "COALESCE(NULLIF(p.sku, ''), p.handle)";

/** [table, SQL returning `key` of the rows that attach to nothing, reason]. */
const CHECKS: readonly [string, string, string][] = [
  ['reviews', `SELECT r.product_key || ' / ' || r.check_item AS key FROM reviews r WHERE NOT EXISTS
    (SELECT 1 FROM products p WHERE ${PRODUCT_KEY} = r.product_key) ORDER BY r.rowid`,
  'no product has this key (its SKU changed or it left the catalog): the review is kept but shows on no product'],
  ['signoffs', `SELECT s.sku AS key FROM signoffs s WHERE NOT EXISTS (SELECT 1 FROM products p WHERE ${PRODUCT_KEY} = s.sku) ORDER BY s.rowid`,
    'no product has this key: the Done sign-off is kept but applies to no product'],
  ['check_results', `SELECT DISTINCT c.handle AS key FROM check_results c WHERE c.handle NOT IN (SELECT handle FROM products) ORDER BY c.handle`,
    'results of a handle that is not in products'],
  ['image_checks', `SELECT i.handle AS key FROM image_checks i WHERE i.handle NOT IN (SELECT handle FROM products) ORDER BY i.handle`,
    'image check of a handle that is not in products'],
  ['collection_products', `SELECT cp.collection || ' / ' || cp.handle AS key FROM collection_products cp
    WHERE cp.handle NOT IN (SELECT handle FROM products) ORDER BY cp.collection, cp.position`, 'member handle is not in products'],
  ['collection_products', `SELECT DISTINCT cp.collection AS key FROM collection_products cp
    WHERE cp.collection NOT IN (SELECT handle FROM collections) ORDER BY cp.collection`, 'collection is not in collections'],
  ['collection_children', `SELECT cc.parent || ' → ' || cc.child AS key FROM collection_children cc WHERE cc.parent NOT IN
    (SELECT handle FROM collections) OR cc.child NOT IN (SELECT handle FROM collections) ORDER BY cc.parent, cc.position`,
  'bubble parent or child is not in collections'],
];

export function unmappedRows(db: Database.Database): Unmapped[] {
  return CHECKS.flatMap(([table, sql, reason]) =>
    (db.prepare(sql).all() as { key: string }[]).map((r) => ({ table, key: r.key, reason })));
}

/** SKU facts: products without SKU (keyed by handle) and SKUs on several handles (they share reviews and Done). */
export function skuNotes(db: Database.Database): string[] {
  const noSku = (db.prepare("SELECT COUNT(*) AS n FROM products WHERE sku IS NULL OR sku = ''").get() as { n: number }).n;
  const shared = db.prepare(`SELECT sku, group_concat(handle, ', ') AS handles FROM (SELECT sku, handle FROM products
    WHERE sku IS NOT NULL AND sku <> '' ORDER BY handle) GROUP BY sku HAVING COUNT(*) > 1 ORDER BY sku`).all() as { sku: string; handles: string }[];
  const out = [`${noSku} product(s) without SKU: their reviews and Done are keyed by handle`];
  out.push(shared.length ? `${shared.length} SKU(s) on more than one handle (they share reviews and Done):` : '0 SKUs on more than one handle');
  for (const s of shared) out.push(`  ${s.sku}: ${s.handles}`);
  return out;
}
