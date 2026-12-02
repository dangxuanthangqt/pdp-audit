// Part B of a season (Python `seasons.build_index`, `seasons.part_b`, docs/business-rules/SEASONS.md): Odoo SKUs with
// the occasion that are on the site (catalog index) but in none of the Part A collections — the collection wins.

import { and, asc, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts, odooProducts, products } from '@/lib/db/schema';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { currentSkipConfigurations, isSkippedConfiguration } from '@/lib/rules/skip-configurations';
import { comparePyStr } from '@/lib/py-compat/sorting';
import { getMeta } from '@/lib/scan/meta';

/** Lookups shared by every occasion of one page render. */
export interface SeasonIndex {
  skusByOccasion: Map<string, string[]>;
  handleOfSku: Map<string, string>;
}

export interface PartB {
  /** On the site (catalog index), not in any Part A collection. */
  handles: string[];
  /** Odoo SKUs with this occasion missing from the catalog index. */
  notOnSite: string[];
}

export function buildIndex(h: DbHandle): SeasonIndex {
  const byOcc = new Map<string, string[]>();
  const odoo = h.db.select({ sku: odooProducts.sku, cfg: odooProducts.configuration, data: odooProducts.data })
    .from(odooProducts).where(eq(odooProducts.activeOnline, true)).orderBy(asc(sql`rowid`)).all();
  const skip = currentSkipConfigurations();
  for (const r of odoo) {
    if (isSkippedConfiguration(r.cfg, skip)) continue;
    const occ = (r.data as OdooProduct).occasion;
    if (occ) (byOcc.get(occ) ?? byOcc.set(occ, []).get(occ)!).push(r.sku);
  }
  for (const skus of byOcc.values()) skus.sort(comparePyStr);
  const since = getMeta(h.db, 'catalog_refreshed_at') ?? '';
  const handleOfSku = new Map<string, string>();
  // On the site = seen by the latest catalog refresh or later (scans), and not found gone (404) since; latest seen wins
  const seen = h.db.select({ handle: products.handle, sku: products.sku }).from(products)
    .where(and(isNotNull(products.sku), gte(products.lastSeenAt, since)))
    .orderBy(asc(products.lastSeenAt), asc(sql`rowid`)).all();
  for (const r of seen) handleOfSku.set(r.sku!, r.handle);
  return { skusByOccasion: byOcc, handleOfSku };
}

export function partB(h: DbHandle, occasion: string, partAHandles: readonly string[], index: SeasonIndex = buildIndex(h)): PartB {
  const members = new Set(partAHandles.length
    ? h.db.select({ handle: collectionProducts.handle }).from(collectionProducts)
      .where(inArray(collectionProducts.collection, [...partAHandles])).all().map((r) => r.handle)
    : []);
  const res: PartB = { handles: [], notOnSite: [] };
  for (const sku of index.skusByOccasion.get(occasion) ?? []) {
    const handle = index.handleOfSku.get(sku);
    if (handle === undefined) res.notOnSite.push(sku);
    else if (!members.has(handle)) res.handles.push(handle);
  }
  return res;
}
