// What the "try it" answers know about the scanned collections table (read only).

import { isNotNull, or } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collections } from '@/lib/db/schema/catalog';
import { getMeta } from '@/lib/scan/meta';

/** When the list of collections was last refreshed from the shop (meta `catalog_refreshed_at`), or null when it never was. */
export const collectionsRefreshedAt = (h: DbHandle): string | null => getMeta(h.db, 'catalog_refreshed_at') || null;

/**
 * Handles of the real collections: the shop gave them an id, or a scan read them. A bubble list adds a bare row (handle and
 * label only) for every handle it names, so a row like that is not proof that the collection exists.
 */
export function realCollectionHandles(h: DbHandle): Set<string> {
  const rows = h.db.select({ handle: collections.handle }).from(collections).where(or(isNotNull(collections.shopifyId), isNotNull(collections.lastScannedAt))).all();
  return new Set(rows.map((r) => r.handle));
}
