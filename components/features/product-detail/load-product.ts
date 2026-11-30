import { isValidHandle } from '@/lib/fetch/storefront';
import { guarded, notFound, unavailable, type Loaded } from '@/components/features/shared/load-result';
import type { ProductDetail } from '@/lib/views/types';

/**
 * `ProductDetail` for `/products/[handle]` (view + Odoo record + the collections listing it). Keyed by handle: history and
 * the "result changed" badge read `check_results` by handle, reviews by product key (sku or handle). Pass A: the read model
 * (phase 06, lib/views/product-view.ts) is not there yet. Pass B: unknown handle -> `notFound()`.
 */
export async function loadProduct(handle: string): Promise<Loaded<ProductDetail>> {
  if (!isValidHandle(handle)) return notFound();
  return guarded(() => unavailable());
}
