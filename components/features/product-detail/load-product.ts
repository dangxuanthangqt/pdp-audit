import { getDbHandle } from '@/lib/db/client';
import { isValidHandle } from '@/lib/fetch/storefront';
import { productDetail } from '@/lib/views/product-detail';
import { ruleLinksOfRows } from '@/components/features/rules-edit/rule-links/load-rule-links';
import type { WithRuleLinks } from '@/lib/rules/locate/rule-links-for-rows';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
import type { ProductDetail } from '@/lib/views/types';

/**
 * `ProductDetail` for `/products/[handle]` (view + Odoo record + the collections listing it). Keyed by handle: history and
 * the "result changed" badge read `check_results` by handle, reviews by product key (sku or handle). `ruleLinks`: where to edit the
 * rule behind each FAIL / MANUAL / NO_REFERENCE row (the "Sửa quy tắc này" chips).
 */
export async function loadProduct(handle: string): Promise<Loaded<WithRuleLinks<ProductDetail>>> {
  if (!isValidHandle(handle)) return notFound();
  return guarded(() => {
    const detail = productDetail(getDbHandle(), handle);
    if (!detail) return notFound();
    return ok({ ...detail, ruleLinks: ruleLinksOfRows(detail.rows.map((r) => ({ configuration: detail.configuration, item: r.item, status: r.status }))) });
  });
}
