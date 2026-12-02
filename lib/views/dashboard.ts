// Dashboard read model (Python `views.dashboard`): tiles, the collections table (only the ones linked from the
// home page unless showAll), missing references, data status and the upcoming-seasons panel. NEW: the list of
// re-opened Done products with their change list, and (phase 04) the health buckets + review counts (dashboard-health.ts).

import { asc, isNotNull, sql } from 'drizzle-orm';
import { FAIL, MANUAL, NO_REFERENCE } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts, collections, products, signoffs } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';
import type { HolidayProvider, IsoDate } from '@/lib/domain/season';
import { parentsOf } from '@/lib/scan/bubbles';
import { getMeta } from '@/lib/scan/meta';
import { siteLinksKnown } from '@/lib/scan/site-links';
import { panel } from '@/lib/season/panel';
import { toSignoff } from '@/lib/signoff/done';
import { dataStatus } from './data-status';
import { healthBuckets, reviewCounts } from './dashboard-health';
import { imagePendingHandles } from './image-row';
import { collectionUrl } from './items';
import { missingReferences } from './missing-references';
import { countOf, doneIndex, perHandleStatus } from './status-counts';
import type { Dashboard, DashboardCollection } from './types';

/** collection → member handles in page order. */
function membersByCollection(h: DbHandle): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const rows = h.db.select({ c: collectionProducts.collection, h: collectionProducts.handle }).from(collectionProducts).orderBy(asc(collectionProducts.position)).all();
  for (const r of rows) {
    const list = out.get(r.c);
    if (list) list.push(r.h);
    else out.set(r.c, [r.h]);
  }
  return out;
}

/** NEW: Done products a scan re-opened because their content changed, newest first. */
function reopenedList(h: DbHandle): Dashboard['reopened'] {
  const rows = h.db.select().from(signoffs).where(isNotNull(signoffs.reopenedAt)).orderBy(sql`${signoffs.reopenedAt} DESC`).all();
  return rows.map((r) => {
    const p = h.db.select({ handle: products.handle, title: products.title }).from(products)
      .where(sql`COALESCE(NULLIF(${products.sku}, ''), ${products.handle}) = ${r.sku}`).orderBy(asc(products.handle)).get();
    return { key: r.sku, handle: p?.handle ?? null, title: p?.title ?? null, reopened_at: r.reopenedAt!, reopen_diff: toSignoff(r).reopen_diff };
  });
}

export interface DashboardOptions {
  today?: IsoDate;
  /** Given: a stale holiday calendar is refreshed with these first (Python). Omitted: the cache is only read (decision 2). */
  providers?: HolidayProvider[];
  showAll?: boolean;
}

/** The collections table and the catalog-wide facts the tiles reuse. */
export function collectionsOverview(h: DbHandle) {
  const byHandle = perHandleStatus(h.db);
  const done = doneIndex(h.db);
  const members = membersByCollection(h);
  const cols = h.db.select().from(collections).orderBy(sql`${collections.title} COLLATE NOCASE`).all();
  const scanned = cols.filter((c) => c.lastScannedAt);
  const imgPending = imagePendingHandles(h, scanned.flatMap((c) => members.get(c.handle) ?? []));
  const linksKnown = siteLinksKnown(h);
  const via = parentsOf(h);
  const rows = cols.map((c): DashboardCollection => {
    const hs = members.get(c.handle) ?? [];
    const isScanned = Boolean(c.lastScannedAt);
    const loaded = Boolean(c.membersRefreshedAt || isScanned);
    const row: DashboardCollection = {
      handle: c.handle, title: c.title || c.handle, url: collectionUrl(c.handle), products: loaded ? hs.length : c.reportedCount,
      products_reported: !loaded && c.reportedCount != null, scanned: isScanned, last_scanned_at: c.lastScannedAt || '', on_site: Boolean(c.onSite) || !linksKnown, via: via[c.handle] ?? null,
    };
    if (!isScanned) return row;
    const active = hs.filter((x) => !done.isDoneHandle(x));
    return {
      ...row, fail: active.filter((x) => countOf(byHandle, x, FAIL)).length, manual: active.filter((x) => countOf(byHandle, x, MANUAL)).length,
      pending: active.filter((x) => imgPending.has(x)).length, done: hs.length - active.length,
    };
  });
  const scannedHandles = new Set(scanned.flatMap((c) => members.get(c.handle) ?? []));
  return { rows, byHandle, done, imgPending, scannedHandles, linksKnown };
}

/** `dashboard(conn, today, providers, show_all)`. */
export async function dashboard(h: DbHandle, opts: DashboardOptions = {}): Promise<Dashboard> {
  const { rows, byHandle, done, imgPending, scannedHandles, linksKnown } = collectionsOverview(h);
  const audited = [...byHandle.keys()];
  const activeAudited = audited.filter((x) => !done.isDoneHandle(x));
  const reviews = reviewCounts(h.db);
  const tiles = {
    audited: audited.length,
    fail: activeAudited.filter((x) => countOf(byHandle, x, FAIL)).length,
    manual: activeAudited.filter((x) => countOf(byHandle, x, MANUAL)).length,
    no_reference: activeAudited.filter((x) => countOf(byHandle, x, NO_REFERENCE)).length,
    pending_images: [...scannedHandles].filter((x) => imgPending.has(x) && !done.isDoneHandle(x)).length,
    needs_fix: reviews.needs_fix,
    done: new Set(audited.map((x) => done.keyOf.get(x)).filter((k) => k !== undefined && done.doneKeys.has(k))).size,
  };
  const skuOf = Object.fromEntries(done.keyOf);
  return {
    tiles, collections: opts.showAll ? rows : rows.filter((c) => c.on_site), missing_refs: missingReferences(h.db, done.isDoneHandle),
    collections_total: rows.length, collections_on_site: rows.filter((c) => c.on_site).length, show_all: Boolean(opts.showAll),
    links_known: linksKnown, site_links_refreshed_at: getMeta(h.db, 'site_links_refreshed_at'), site_links_error: getMeta(h.db, 'site_links_error'),
    status: dataStatus(h.db),
    seasons: await panel(h, opts.today ?? nowIso().slice(0, 10), { doneKeys: done.doneKeys, skuOf, providers: opts.providers }),
    reopened: reopenedList(h),
    health: healthBuckets(byHandle, done.isDoneHandle), reviews,
  };
}
