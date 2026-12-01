// Collections active on the site = linked from the lovepop.com home page (Python `data.refresh_site_links`,
// `site_links_known`; Vi 2026-11-20: only these are reviewed). A bad fetch never wipes the previous marks.

import { count, eq, inArray } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collections } from '@/lib/db/schema/catalog';
import { nowIso } from '@/lib/db/time';
import { siteLinkHandles } from '@/lib/fetch/html-parse';
import { FetchError } from '@/lib/fetch/http-errors';
import { loadCollectionChildren } from '@/lib/rules/rule-sets';
import { applyManualChildren, markChildrenOnSite } from './bubbles';
import { getMeta, setMeta } from './meta';

/**
 * Mark the collections linked from the home page as on the site. Returns how many are linked, or null when the home
 * page could not be read or had no collection link (the previous marks are kept). Like Python, any FetchError
 * (RateLimited included) is recorded in `site_links_error` instead of stopping the caller; the client then refuses
 * the caller's next request, which does stop it.
 */
export async function refreshSiteLinks(h: DbHandle, sf: { client: { getText(path: string): Promise<string> } }): Promise<number | null> {
  let handles: Set<string>;
  try {
    handles = siteLinkHandles(await sf.client.getText('/'));
  } catch (e) {
    if (!(e instanceof FetchError)) throw e;
    setMeta(h.db, 'site_links_error', e.message);
    return null;
  }
  if (handles.size === 0) {
    setMeta(h.db, 'site_links_error', 'the home page had no collection link');
    return null;
  }
  // The manual bubble lists first: a blocked rule unit (RuleUnitError) then stops the job before anything is written.
  const manualLists = loadCollectionChildren();
  h.db.transaction((tx) => {
    tx.update(collections).set({ onSite: false }).run();
    tx.update(collections).set({ onSite: true }).where(inArray(collections.handle, [...handles])).run();
    setMeta(tx, 'site_links_refreshed_at', nowIso());
    setMeta(tx, 'site_links_error', '');
  });
  applyManualChildren(h, manualLists);
  markChildrenOnSite(h);
  return h.db.select({ n: count() }).from(collections).where(eq(collections.onSite, true)).get()?.n ?? 0;
}

export const siteLinksKnown = (h: DbHandle): boolean => Boolean(getMeta(h.db, 'site_links_refreshed_at'));
