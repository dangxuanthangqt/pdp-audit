// Catalog-wide counts the dashboard and the bubble list share (Python `views._per_handle_status`, `sku_of`,
// `done_keys`): how many results of each status every handle has, and which handles are Done.

import { checkResults } from '@/lib/db/schema';
import type { AppDb } from '@/lib/db/client';
import { activeDoneKeys } from '@/lib/signoff/done';
import { productKeysByHandle } from '@/lib/signoff/product-key';

export type StatusCounts = Readonly<Record<string, number>>;

/** `_per_handle_status(conn)`: handle -> status -> count (handles in first-seen table order). */
export function perHandleStatus(db: Pick<AppDb, 'select'>): Map<string, Record<string, number>> {
  const out = new Map<string, Record<string, number>>();
  for (const r of db.select({ handle: checkResults.handle, status: checkResults.status }).from(checkResults).all()) {
    let c = out.get(r.handle);
    if (!c) out.set(r.handle, (c = {}));
    c[r.status] = (c[r.status] ?? 0) + 1;
  }
  return out;
}

/** `by_handle[h][status]` with Python's defaultdict(Counter) semantics (0 when absent). */
export const countOf = (byHandle: Map<string, StatusCounts>, handle: string, status: string): number => byHandle.get(handle)?.[status] ?? 0;

/** Who is Done: product keys by handle (Python `sku_of`) and the active Done keys. */
export interface DoneIndex {
  keyOf: Map<string, string>;
  doneKeys: Set<string>;
  /** Whether a handle's product is Done (`sku_of.get(h) in done_keys`; unknown handles are not). */
  isDoneHandle(handle: string): boolean;
}

export function doneIndex(db: Pick<AppDb, 'select'>): DoneIndex {
  const keyOf = productKeysByHandle(db);
  const doneKeys = activeDoneKeys(db);
  return {
    keyOf, doneKeys,
    isDoneHandle: (handle) => {
      const key = keyOf.get(handle);
      return key !== undefined && doneKeys.has(key);
    },
  };
}
