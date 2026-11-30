// A collection's product list without PDP HTML (Python `data.refresh_members`). The list is what a visitor sees: the
// live grid (Constructor) in grid order, followed by any product of the Shopify collection that is not on the grid;
// each membership row records where the product came from.
//
//   fresh=false   a grid-only product already in the product cache is not fetched again (season list refresh)
//   shopify=false only the live grid, without the Shopify collection's bulk JSON pages, which lovepop.com rate-limits
//                 (2026-11-20); the Shopify list is still read when the page has no readable grid
//
// One deliberate difference from Python: a Shopify list item in a shape we do not read is skipped and reported in
// `htmlErrors` (UnexpectedShape) instead of failing the whole collection.

import { eq, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts, collections } from '@/lib/db/schema/catalog';
import { nowIso } from '@/lib/db/time';
import type { NotifyFn } from '@/lib/domain/injectables';
import type { ConstructorItem } from '@/lib/fetch/constructor';
import { FetchError, RateLimited, UnexpectedShape } from '@/lib/fetch/http-errors';
import { normalizeProductJs, type NormalizedProduct } from '@/lib/fetch/product-normalize';
import type { ShopifyProductJson } from '@/lib/fetch/storefront';
import { refreshChildren } from './bubbles';
import { normalizeAll } from './catalog';
import { liveGrid } from './live-grid';
import { productRow, upsertProductJsonTx } from './product-store';
import { BOTH, GRID, GRID_ONLY, newScanSummary, SHOPIFY, SHOPIFY_ONLY, type ScanSummary } from './scan-summary';

/** What refresh_members reads from the storefront (a Storefront instance). */
export interface MembersStorefront {
  collectionPageHtml(handle: string): Promise<string>;
  constructorBrowse(collectionId: string, key: string): Promise<ConstructorItem[]>;
  collectionProducts(handle: string): Promise<ShopifyProductJson[]>;
  productJs(handle: string): Promise<Record<string, unknown>>;
}

export interface MembersOptions {
  fresh?: boolean;
  shopify?: boolean;
  progress?: NotifyFn;
}

type Rec = NormalizedProduct;

async function readShopifyList(sf: MembersStorefront, handle: string, s: ScanSummary): Promise<Map<string, Rec>> {
  const { records, skipped } = normalizeAll(await sf.collectionProducts(handle));
  s.htmlErrors.push(...skipped.map((e) => `${e} (Shopify collection list)`));
  return new Map(records.map((r) => [r.handle, r]));
}

/** refresh_members → [summary, records in list order]. RateLimited propagates (the job must stop). */
export async function refreshMembers(
  h: DbHandle, sf: MembersStorefront, handle: string, opts: MembersOptions = {},
): Promise<[ScanSummary, Rec[]]> {
  const { fresh = true, shopify = true, progress } = opts;
  progress?.(`Reading the live collection grid of ${handle} (Constructor) …`);
  const grid = await liveGrid(sf, handle);
  await refreshChildren(h, sf, handle); // same page as liveGrid, already cached → no extra request
  const now = nowIso();
  const readShop = shopify || grid.handles === null;
  const s = newScanSummary(handle, { constructorId: grid.constructorId, gridError: grid.error });
  const shop = readShop ? await readShopifyList(sf, handle, s) : new Map<string, Rec>();
  s.shopifyCount = shop.size;

  const recs: Rec[] = [];
  const toStore: Rec[] = [...shop.values()];
  const source = new Map<string, string>();
  if (grid.handles === null) {
    recs.push(...shop.values());
    for (const k of shop.keys()) source.set(k, SHOPIFY);
  } else {
    const gridSet = new Set(grid.handles);
    for (const gh of grid.handles) {
      const inShop = shop.get(gh);
      if (inShop) {
        recs.push(inShop);
        source.set(gh, BOTH);
        continue;
      }
      const cached = fresh ? null : productRow(h, gh);
      if (cached !== null) {
        recs.push(cached);
      } else {
        progress?.(`  on the live grid only: ${gh}`);
        let rec: Rec;
        try {
          rec = normalizeProductJs(await sf.productJs(gh));
        } catch (e) {
          if (e instanceof RateLimited || !(e instanceof FetchError || e instanceof UnexpectedShape)) throw e;
          s.htmlErrors.push(`${gh}: on the live grid but the product could not be read (${e.message})`);
          continue;
        }
        recs.push(rec);
        toStore.push(rec);
      }
      if (!readShop) {
        source.set(gh, GRID); // Shopify list not read: unknown whether it is also in the Shopify collection
        continue;
      }
      source.set(gh, GRID_ONLY);
      s.gridOnly.push(gh);
    }
    for (const [sh, rec] of shop) {
      if (gridSet.has(sh)) continue;
      recs.push(rec);
      source.set(sh, SHOPIFY_ONLY);
      s.shopifyOnly.push(sh);
    }
  }
  s.products = recs.length;

  h.db.transaction((tx) => {
    for (const rec of toStore) upsertProductJsonTx(tx, rec, now);
    tx.delete(collectionProducts).where(eq(collectionProducts.collection, handle)).run();
    recs.forEach((r, position) => {
      tx.insert(collectionProducts).values({ collection: handle, handle: r.handle, position, source: source.get(r.handle) ?? null }).run();
    });
    tx.insert(collections).values({ handle }).onConflictDoNothing({ target: collections.handle }).run();
    tx.update(collections).set({
      productCount: recs.length, constructorId: grid.constructorId, gridCount: grid.handles?.length ?? null,
      shopifyCount: readShop ? shop.size : sql`${collections.shopifyCount}`, gridError: grid.error, membersRefreshedAt: now,
    }).where(eq(collections.handle, handle)).run();
  });
  s.title = collectionTitle(h, handle);
  return [s, recs];
}

export const collectionTitle = (h: DbHandle, handle: string): string | null =>
  h.db.select({ title: collections.title }).from(collections).where(eq(collections.handle, handle)).get()?.title ?? null;
