// Collection page read model (Python `views.collection_view`, `_children_view`): the listing of its products plus the
// live-grid facts and the bubble sub-collections with their audit counts.

import { eq } from 'drizzle-orm';
import { FAIL, MANUAL } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts as membership, collections } from '@/lib/db/schema';
import { childrenOf } from '@/lib/scan/bubbles';
import { collectionRows } from '@/lib/scan/product-store';
import { imagePendingHandles } from './image-row';
import { collectionUrl } from './items';
import { listingOverRecords } from './product-view';
import { countOf, doneIndex, perHandleStatus } from './status-counts';
import type { ChildRow, CollectionView, Filters } from './types';

type CollectionRow = typeof collections.$inferSelect;

export const collectionRow = (h: DbHandle, handle: string): CollectionRow | undefined =>
  h.db.select().from(collections).where(eq(collections.handle, handle)).get();

export const memberHandles = (h: DbHandle, collection: string): string[] =>
  h.db.select({ handle: membership.handle }).from(membership).where(eq(membership.collection, collection)).all().map((r) => r.handle);

/** `_children_view(conn, handle)`: bubbles in page order; counts only for scanned children. */
export function childrenView(h: DbHandle, handle: string): Pick<CollectionView, 'children' | 'children_source'> {
  const kids = childrenOf(h, handle);
  if (!kids.length) return { children: [], children_source: null };
  const byHandle = perHandleStatus(h.db);
  const done = doneIndex(h.db);
  const children = kids.map((k): ChildRow => {
    const c = collectionRow(h, k.child);
    const row: ChildRow = { handle: k.child, label: k.label, scanned: Boolean(c?.lastScannedAt) };
    if (!row.scanned) return row;
    const hs = memberHandles(h, k.child);
    const active = hs.filter((x) => !done.isDoneHandle(x));
    return {
      ...row, products: hs.length, fail: active.filter((x) => countOf(byHandle, x, FAIL)).length,
      manual: active.filter((x) => countOf(byHandle, x, MANUAL)).length, pending: imagePendingHandles(h, active).size,
      last_scanned_at: c!.lastScannedAt!,
    };
  });
  return { children, children_source: kids[0]!.source };
}

/** `collection_view(conn, handle, f)`. A never-scanned or unknown collection gives an empty, unscanned view. */
export function collectionView(h: DbHandle, handle: string, f: Filters): CollectionView {
  const col = collectionRow(h, handle);
  return {
    ...listingOverRecords(h, collectionRows(h, handle), f, handle, null),
    kind: 'collection', base_url: `/collections/${handle}`, handle, title: col?.title || handle, url: collectionUrl(handle),
    scanned: Boolean(col?.lastScannedAt), last_scanned_at: col?.lastScannedAt ?? null, constructor_id: col?.constructorId ?? null,
    grid_count: col?.gridCount ?? null, shopify_count: col?.shopifyCount ?? null, grid_error: col?.gridError ?? null,
    ...childrenView(h, handle),
  };
}
