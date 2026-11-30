// The collection list and the catalog index (Python `data.refresh_collections`, `data.refresh_catalog`).
//
// Deliberate difference from Python (follow-up group C): an answer without the `products` key, or a catalog of 0
// products, is a FAILED refresh. Python stored nothing and still advanced `catalog_refreshed_at`, which made every
// product look gone from the site (Part B, peer prices and duplicate titles all read "seen since the last refresh").

import { and, count, eq, isNull, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collections, products } from '@/lib/db/schema/catalog';
import { odooProducts } from '@/lib/db/schema/odoo';
import { nowIso } from '@/lib/db/time';
import type { NotifyFn } from '@/lib/domain/injectables';
import { FetchError, UnexpectedShape } from '@/lib/fetch/http-errors';
import { normalizeProduct, type NormalizedProduct } from '@/lib/fetch/product-normalize';
import type { ListResult, ShopifyProductJson } from '@/lib/fetch/storefront';
import { setMeta } from './meta';
import { upsertProductJsonTx } from './product-store';
import { refreshSiteLinks } from './site-links';

/** The catalog refresh got no usable product list: nothing was stored and `catalog_refreshed_at` did not move. */
export class CatalogRefreshFailed extends FetchError {}

const text = (v: unknown): string | null => (typeof v === 'string' ? v : v === null || v === undefined ? null : String(v));
const int = (v: unknown): number | null => (typeof v === 'number' && Number.isSafeInteger(v) ? v : null);

/** `refresh_collections`: every collection from collections.json, then the home-page links. Returns the count. */
export async function refreshCollections(
  h: DbHandle, sf: { collections(): Promise<ShopifyProductJson[]>; client: { getText(path: string): Promise<string> } },
): Promise<number> {
  const cols = await sf.collections();
  const now = nowIso();
  h.db.transaction((tx) => {
    for (const c of cols) {
      tx.insert(collections).values({
        handle: c.handle, shopifyId: int(c.id), title: text(c.title), reportedCount: int(c.products_count),
        shopifyUpdatedAt: text(c.updated_at), listedAt: now,
      }).onConflictDoUpdate({
        target: collections.handle,
        set: {
          shopifyId: sql`excluded.shopify_id`, title: sql`excluded.title`, reportedCount: sql`excluded.reported_count`,
          shopifyUpdatedAt: sql`excluded.shopify_updated_at`, listedAt: sql`excluded.listed_at`,
        },
      }).run();
    }
    setMeta(tx, 'collections_refreshed_at', now);
  });
  await refreshSiteLinks(h, sf);
  return cols.length;
}

/** `refresh_catalog`: every product on the site, storefront JSON only (no PDP HTML). */
export async function refreshCatalog(
  h: DbHandle, sf: { allProductsResult(progress?: (page: number, n: number) => void): Promise<ListResult> }, progress?: NotifyFn,
): Promise<{ products: number; refreshed_at: string; skipped: string[] }> {
  const { items, keyMissing } = await sf.allProductsResult((page, n) => progress?.(`  page ${page}: ${n} products`));
  if (keyMissing) throw new CatalogRefreshFailed('The storefront answered without a product list: the catalog index was not refreshed.');
  if (!items.length) throw new CatalogRefreshFailed('The storefront listed 0 products: the catalog index was not refreshed.');
  const { records, skipped } = normalizeAll(items);
  if (skipped.length) progress?.(`Skipped ${skipped.length} product(s) in an unexpected shape: ${skipped.slice(0, 5).join('; ')}`);
  const now = nowIso();
  h.db.transaction((tx) => {
    for (const rec of records) upsertProductJsonTx(tx, rec, now);
    setMeta(tx, 'catalog_refreshed_at', now);
    setMeta(tx, 'catalog_count', String(items.length));
  });
  return { products: items.length, refreshed_at: now, skipped };
}

/** normalize_product over a list; an item in a shape we do not read is skipped and reported, never fatal (UnexpectedShape). */
export function normalizeAll(items: readonly ShopifyProductJson[]): { records: NormalizedProduct[]; skipped: string[] } {
  const records: NormalizedProduct[] = [];
  const skipped: string[] = [];
  for (const p of items) {
    try {
      records.push(normalizeProduct(p));
    } catch (e) {
      if (!(e instanceof UnexpectedShape)) throw e;
      skipped.push(`${p.handle}: ${e.message}`);
    }
  }
  return { records, skipped };
}

/** Products seen by a catalog refresh whose SKU is not in the Odoo export (Python cmd_catalog "not found in Odoo"). */
export function countNotInOdoo(h: DbHandle, refreshedAt: string): number {
  return h.db.select({ n: count() }).from(products).leftJoin(odooProducts, eq(odooProducts.sku, products.sku))
    .where(and(eq(products.lastSeenAt, refreshedAt), isNull(odooProducts.sku))).get()?.n ?? 0;
}
