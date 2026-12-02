import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { products } from '@/lib/db/schema/catalog';
import { getMeta } from '@/lib/scan/meta';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';

/** One line of the list: the few fields the table shows (a description or image list is never loaded here). */
export interface CatalogRow {
  handle: string;
  title: string | null;
  sku: string | null;
  price: number | null;
  available: boolean | null;
  product_type: string | null;
  last_seen_at: string | null;
}

export interface CatalogData {
  /** When the catalog was last read from lovepop.com (`meta.catalog_refreshed_at`). */
  refreshed_at: string | null;
  rows: CatalogRow[];
}

/** Every product the catalog refresh stored from lovepop.com, by title. */
export async function loadCatalogData(): Promise<Loaded<CatalogData>> {
  return guarded(() => {
    const db = getDb();
    const rows = db
      .select({
        handle: products.handle,
        title: products.title,
        sku: products.sku,
        price: products.price,
        available: products.available,
        product_type: products.productType,
        last_seen_at: products.lastSeenAt,
      })
      .from(products)
      .orderBy(sql`lower(${products.title})`, products.handle)
      .all();
    return ok({ refreshed_at: getMeta(db, 'catalog_refreshed_at'), rows });
  });
}
