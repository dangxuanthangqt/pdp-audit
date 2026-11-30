// Product key = SKU, or the handle when there is no SKU (Python `signoff.product_key`). Reviews and Done sign-offs
// are keyed by it; check results and image checks stay keyed by handle. API mutations receive a handle and derive
// the key here, so a client can never write a review or a Done under a key that does not belong to the product.

import { eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { products } from '@/lib/db/schema';
import { productKey } from '@/lib/domain/product';

export { productKey };

/** The key of a stored product (`sku || handle`), or null when the handle is not in `products`. */
export function productKeyOfHandle(db: Pick<AppDb, 'select'>, handle: string): string | null {
  const row = db.select({ sku: products.sku }).from(products).where(eq(products.handle, handle)).get();
  return row ? productKey({ handle, sku: row.sku }) : null;
}

/** handle -> product key for every stored product (Python `sku_of`: `{handle: sku or handle}`). */
export function productKeysByHandle(db: Pick<AppDb, 'select'>): Map<string, string> {
  const out = new Map<string, string>();
  for (const r of db.select({ handle: products.handle, sku: products.sku }).from(products).all()) out.set(r.handle, productKey(r));
  return out;
}
