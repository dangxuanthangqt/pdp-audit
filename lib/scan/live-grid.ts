// The product grid a visitor sees on a collection page (Python `data.live_grid`): collection pages render their grid
// from Constructor.io, so the page HTML names the Constructor collection and the public key.

import { constructorKeyFallback } from '@/lib/fetch/fetch-config';
import { constructorHandle } from '@/lib/fetch/html-parse';
import type { ConstructorItem } from '@/lib/fetch/constructor';
import { parseCollectionGridConfig } from '@/lib/fetch/html-parse';
import { FetchError, RateLimited } from '@/lib/fetch/http-errors';

export interface LiveGridSource {
  collectionPageHtml(handle: string): Promise<string>;
  constructorBrowse(collectionId: string, key: string): Promise<ConstructorItem[]>;
}

export interface LiveGrid {
  constructorId: string | null;
  /** Grid order; null when the page has no Constructor grid or the grid could not be read (`error` says why). */
  handles: string[] | null;
  error: string | null;
}

/** A FetchError that is not a rate limit (the one error that must stop the whole job). */
const isSoftFetchError = (e: unknown): e is FetchError => e instanceof FetchError && !(e instanceof RateLimited);

/** Product handles of Constructor results, first occurrence wins, grid order kept. */
export function gridHandles(items: readonly ConstructorItem[]): string[] {
  const out: string[] = [];
  for (const it of items) {
    const h = constructorHandle(it);
    if (h && !out.includes(h)) out.push(h);
  }
  return out;
}

export async function liveGrid(sf: LiveGridSource, handle: string): Promise<LiveGrid> {
  let cfg: ReturnType<typeof parseCollectionGridConfig>;
  try {
    cfg = parseCollectionGridConfig(await sf.collectionPageHtml(handle));
  } catch (e) {
    if (!isSoftFetchError(e)) throw e;
    return { constructorId: null, handles: null, error: `Could not open the collection page (${e.message}); using the Shopify collection list` };
  }
  const cid = cfg.constructor_id;
  if (!cid || !cfg.enabled) return { constructorId: null, handles: null, error: null };
  let items: ConstructorItem[];
  try {
    items = await sf.constructorBrowse(cid, cfg.key || constructorKeyFallback());
  } catch (e) {
    if (!isSoftFetchError(e)) throw e;
    return {
      constructorId: cid, handles: null,
      error: `Could not read the live grid from Constructor ('${cid}': ${e.message}); using the Shopify collection list`,
    };
  }
  return { constructorId: cid, handles: gridHandles(items), error: null };
}
