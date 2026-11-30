// Product detail (NEW page, GET /api/products/[handle]): the product view outside any collection, its Odoo record and
// the collections that list it.

import { asc, eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts, collections } from '@/lib/db/schema';
import { productRow } from '@/lib/scan/product-store';
import { signoffMap } from '@/lib/signoff/done';
import { productKey } from '@/lib/signoff/product-key';
import { productView } from './product-view';
import type { ProductDetail } from './types';

/** null when the handle is not a stored product. */
export function productDetail(h: DbHandle, handle: string): ProductDetail | null {
  const prod = productRow(h, handle);
  if (!prod) return null;
  const view = productView(h, prod, null, signoffMap(h, [productKey(prod)]));
  const listedIn = h.db.select({ handle: collectionProducts.collection, title: collections.title }).from(collectionProducts)
    .leftJoin(collections, eq(collections.handle, collectionProducts.collection))
    .where(eq(collectionProducts.handle, handle)).orderBy(asc(collectionProducts.collection)).all();
  return {
    ...view, odoo: prod.odoo ? { ...prod.odoo } : null,
    collections: listedIn.map((c) => ({ handle: c.handle, title: c.title || c.handle })),
  };
}
