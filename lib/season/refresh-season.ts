// Light season refresh (Python `pipeline.refresh_season`, docs/business-rules/SEASONS.md): make the Part A collection
// lists fresh (live grid only), then check every Part B product from the catalog index. A PDP page is opened only
// where the Flash Sale badge could change the result: badge unknown AND a price result FAIL/MANUAL (Vi 2026-11-20,
// after HTTP 429s on ~1,900 requests). RateLimited stops the job; what was read stays saved.

import { count, eq } from 'drizzle-orm';
import { FAIL, MANUAL } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { collections, products } from '@/lib/db/schema/catalog';
import { nowIso } from '@/lib/db/time';
import type { NotifyFn } from '@/lib/domain/injectables';
import type { ProductRecord } from '@/lib/domain/product';
import { FetchError, NotFound, RateLimited } from '@/lib/fetch/http-errors';
import { Storefront } from '@/lib/fetch/storefront';
import { loadSeasonsConfig, type SeasonsConfig } from '@/lib/rules/rule-sets';
import { refreshCatalog, refreshCollections } from '@/lib/scan/catalog';
import { checkProducts as realCheckProducts, type CheckOnly, type CheckRun } from '@/lib/scan/check-collection';
import { refreshMembers } from '@/lib/scan/members';
import { getMeta } from '@/lib/scan/meta';
import { productRow, updateProductHtml } from '@/lib/scan/product-store';
import { parsePdp } from '@/lib/scan/scan-collection';
import { refreshSiteLinks } from '@/lib/scan/site-links';
import { partB } from './part-b';
import { isStale, seasonalCollections } from './seasons';

/** Home-page links older than this are read again before the season refresh. */
export const CATALOG_MAX_AGE_HOURS = 24;

export interface SeasonRun {
  occasion: string;
  collections: number;
  refreshed: string[];
  errors: string[];
  /** Part B products no longer on the site (404). */
  gone: string[];
  partB: number;
  /** Part B PDP pages opened for the Flash Sale badge. */
  pdpFetched: number;
  check: CheckRun | null;
}

export type CheckProductsFn = (h: DbHandle, rows: ProductRecord[], only?: CheckOnly) => Promise<CheckRun>;

const olderThan = (ts: string | null, hours: number): boolean => !ts || isStale({ members_refreshed_at: ts, last_scanned_at: null }, hours, nowIso());
const rowsOf = (h: DbHandle, handles: readonly string[]): ProductRecord[] =>
  handles.map((ph) => productRow(h, ph)).filter((r): r is ProductRecord => r !== null);

export async function refreshSeason(h: DbHandle, occasion: string, opts: {
  sf?: Storefront; cfg?: SeasonsConfig; progress?: NotifyFn; checkProducts?: CheckProductsFn;
} = {}): Promise<SeasonRun> {
  const sf = opts.sf ?? new Storefront();
  const progress: NotifyFn = opts.progress ?? (() => undefined);
  const check = opts.checkProducts ?? realCheckProducts;
  sf.client.notify = progress;
  const cfg = opts.cfg ?? loadSeasonsConfig();
  const occCfg = cfg.occasions[occasion];
  if (!occCfg) throw new Error(`Unknown occasion: ${occasion}`);
  if ((h.db.select({ n: count() }).from(collections).get()?.n ?? 0) === 0) {
    progress('Loading the collection list …');
    await refreshCollections(h, sf);
  }
  if (olderThan(getMeta(h.db, 'site_links_refreshed_at'), CATALOG_MAX_AGE_HOURS)) {
    progress('Reading which collections are linked on lovepop.com …');
    await refreshSiteLinks(h, sf);
  }
  if (!getMeta(h.db, 'catalog_refreshed_at')) {
    // Only when missing: the catalog's bulk /products.json pages are what lovepop.com rate-limits (2026-11-20)
    progress('Building the catalog index (first time, ~1 minute) …');
    await refreshCatalog(h, sf, progress);
  }

  const run: SeasonRun = { occasion, collections: 0, refreshed: [], errors: [], gone: [], partB: 0, pdpFetched: 0, check: null };
  const cols = seasonalCollections(h, occCfg);
  run.collections = cols.length;
  const now = nowIso();
  const stale = cols.filter((c) => isStale(c, cfg.membership_max_age_hours ?? 24, now));
  for (const [i, c] of stale.entries()) {
    progress(`Collection list ${i + 1}/${stale.length}: ${c.handle}`);
    try {
      await refreshMembers(h, sf, c.handle, { fresh: false, shopify: false });
      run.refreshed.push(c.handle);
    } catch (e) {
      if (e instanceof RateLimited || !(e instanceof FetchError)) throw e;
      run.errors.push(`${c.handle}: ${e.message}`);
    }
  }

  const handles = partB(h, occasion, cols.map((c) => c.handle)).handles;
  run.partB = handles.length;
  progress(`Checking ${handles.length} products from the catalog index …`);
  run.check = await check(h, rowsOf(h, handles));
  const need = run.check.price
    .filter(([row, res]) => (row.flash_sale ?? null) === null && res.some((r) => r.status === FAIL || r.status === MANUAL))
    .map(([row]) => row.handle);
  run.pdpFetched = need.length;
  for (const [i, ph] of need.entries()) {
    progress(`Flash Sale badge ${i + 1}/${need.length}: ${ph}`);
    try {
      updateProductHtml(h, ph, parsePdp(await sf.pdpHtml(ph)), nowIso());
    } catch (e) {
      if (e instanceof NotFound) {
        // Gone since the catalog index was built: no longer on the site until the next catalog refresh
        h.db.update(products).set({ lastSeenAt: null }).where(eq(products.handle, ph)).run();
        run.gone.push(ph);
      } else if (e instanceof RateLimited || !(e instanceof FetchError)) {
        throw e;
      } else {
        run.errors.push(`${ph}: ${e.message}`);
      }
    }
  }
  if (need.length) {
    progress('Running checks again with the Flash Sale badges …');
    run.check = await check(h, rowsOf(h, handles.filter((x) => !run.gone.includes(x))));
  }
  return run;
}
