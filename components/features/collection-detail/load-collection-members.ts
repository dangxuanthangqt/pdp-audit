import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { collectionProducts, collections, products } from '@/lib/db/schema/catalog';
import { isValidHandle } from '@/lib/fetch/storefront';
import type { CatalogRow } from '@/components/features/catalog-data/load-catalog-data';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';

export interface CollectionMembers {
  /** In the order of the collection page. */
  rows: CatalogRow[];
  /** When the product list was read (`collections.members_refreshed_at`), null when it never was. */
  read_at: string | null;
}

/**
 * The products stored for one collection (membership + the catalog's product data), without any check result: what a
 * collection page shows before its first scan, once the list was read (job `members`, a scan, a season refresh).
 */
export async function loadCollectionMembers(handle: string): Promise<Loaded<CollectionMembers>> {
  if (!isValidHandle(handle)) return notFound();
  return guarded(() => {
    const db = getDb();
    const rows = db
      .select({
        handle: products.handle, title: products.title, sku: products.sku, price: products.price, available: products.available,
        product_type: products.productType, last_seen_at: products.lastSeenAt,
      })
      .from(collectionProducts)
      .innerJoin(products, eq(products.handle, collectionProducts.handle))
      .where(eq(collectionProducts.collection, handle))
      .orderBy(asc(collectionProducts.position))
      .all();
    const read = db.select({ at: collections.membersRefreshedAt }).from(collections).where(eq(collections.handle, handle)).get();
    return ok({ rows, read_at: read?.at ?? null });
  });
}
