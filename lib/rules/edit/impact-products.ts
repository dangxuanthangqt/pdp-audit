// The products an impact is measured on: those with check results (the last check of each product, which is what is on
// the screens), read from the database, never from the shop. `collectionsByHandle` names one collection per product for
// the examples (the first it was scanned in).

import { asc, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { checkResults, collectionProducts } from '@/lib/db/schema';
import type { ProductRecord } from '@/lib/domain/product';
import { productRecords } from '@/lib/scan/product-store';

type Reader = Pick<DbHandle, 'db'>;

/** Products having at least one check result, in handle order; a result whose product row is gone is left out. */
export function impactProducts(h: DbHandle): ProductRecord[] {
  const handles = h.db.selectDistinct({ handle: checkResults.handle }).from(checkResults).orderBy(asc(checkResults.handle)).all();
  return productRecords(h, handles.map((r) => r.handle));
}

/** handle → the first collection that lists it (table order). */
export function collectionsByHandle(h: Reader): Map<string, string> {
  const out = new Map<string, string>();
  for (const r of h.db.select({ handle: collectionProducts.handle, collection: collectionProducts.collection }).from(collectionProducts).orderBy(asc(sql`rowid`)).all()) {
    if (!out.has(r.handle)) out.set(r.handle, r.collection);
  }
  return out;
}
