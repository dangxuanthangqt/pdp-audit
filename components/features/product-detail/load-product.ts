import { getDbHandle } from '@/lib/db/client';
import { isValidHandle } from '@/lib/fetch/storefront';
import { productDetail } from '@/lib/views/product-detail';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
import type { ProductDetail } from '@/lib/views/types';

/**
 * `ProductDetail` for `/products/[handle]` (view + Odoo record + the collections listing it). Keyed by handle: history and
 * the "result changed" badge read `check_results` by handle, reviews by product key (sku or handle).
 */
export async function loadProduct(handle: string): Promise<Loaded<ProductDetail>> {
  if (!isValidHandle(handle)) return notFound();
  return guarded(() => {
    const detail = productDetail(getDbHandle(), handle);
    return detail ? ok(detail) : notFound();
  });
}
