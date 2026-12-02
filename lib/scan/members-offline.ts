// A collection list without any lovepop.com request (Python `data.members_offline`), for when Cloudflare blocks the
// tool (HTTP 429). The grid comes from Constructor (ac.cnstrc.com, not blocked): the given id, else the stored
// constructor_id, else the collection handle. Product data comes from the local catalog index / product cache; grid
// products missing from it are left out and listed in htmlErrors. Flash Sale badges are not re-read.

import { currentSkipConfigurations } from '@/lib/rules/skip-configurations';
import { eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts, collections } from '@/lib/db/schema/catalog';
import { nowIso } from '@/lib/db/time';
import type { NotifyFn } from '@/lib/domain/injectables';
import type { ConstructorItem } from '@/lib/fetch/constructor';
import { constructorKeyFallback } from '@/lib/fetch/fetch-config';
import { gridHandles } from './live-grid';
import { collectionTitle } from './members';
import { getMeta } from './meta';
import { hasProduct, odooProduct, productRow } from './product-store';
import { GRID, newScanSummary, tallyOdoo, type ScanSummary } from './scan-summary';

/** The Constructor grid has no products for this id: the scan cannot list the collection offline. */
export class EmptyOfflineGrid extends Error {
  constructor(cid: string) {
    super(`Constructor has no products for '${cid}'. Pass the right Constructor collection id.`);
    this.name = 'EmptyOfflineGrid';
  }
}

/**
 * `markScanned: false` is the list-only read (job `members`): the membership is stored but the collection does not count
 * as scanned (no `last_scanned_at`), and no "lovepop.com was blocking" note is written, because nothing was blocked.
 */
export async function membersOffline(
  h: DbHandle, sf: { constructorBrowse(collectionId: string, key: string): Promise<ConstructorItem[]> }, handle: string,
  constructorId: string | null = null, progress?: NotifyFn, opts: { markScanned?: boolean } = {},
): Promise<ScanSummary> {
  const { markScanned = true } = opts;
  const stored = h.db.select({ cid: collections.constructorId }).from(collections).where(eq(collections.handle, handle)).get()?.cid;
  const cid = constructorId || stored || handle;
  progress?.(`Reading the live grid from Constructor ('${cid}') …`);
  const grid = gridHandles(await sf.constructorBrowse(cid, constructorKeyFallback()));
  if (!grid.length) throw new EmptyOfflineGrid(cid);
  const s = newScanSummary(handle, { constructorId: cid });
  const have = grid.filter((g) => hasProduct(h, g));
  s.htmlErrors = grid.filter((g) => !have.includes(g)).map((g) => `${g}: on the live grid but not in the local catalog index`);
  const cat = getMeta(h.db, 'catalog_refreshed_at') || 'never';
  const note = markScanned
    ? `Read offline (lovepop.com was blocking the tool): grid from Constructor '${cid}', product data from the ` +
      `catalog index of ${cat.slice(0, 10)}; Flash Sale badges not re-read`
    : null;
  const now = nowIso();
  h.db.transaction((tx) => {
    tx.delete(collectionProducts).where(eq(collectionProducts.collection, handle)).run();
    have.forEach((ph, position) => tx.insert(collectionProducts).values({ collection: handle, handle: ph, position, source: GRID }).run());
    tx.insert(collections).values({ handle }).onConflictDoNothing({ target: collections.handle }).run();
    tx.update(collections).set({
      productCount: have.length, constructorId: cid, gridCount: grid.length, gridError: note, membersRefreshedAt: now,
      ...(markScanned ? { lastScannedAt: now } : {}),
    }).where(eq(collections.handle, handle)).run();
  });
  s.products = have.length;
  s.gridError = note;
  const skip = currentSkipConfigurations();
  for (const ph of have) {
    const op = odooProduct(h, productRow(h, ph)?.sku);
    if (op === null) {
      s.notInOdoo.push(ph);
      continue;
    }
    tallyOdoo(s, op, skip);
  }
  s.title = collectionTitle(h, handle);
  return s;
}
