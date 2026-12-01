// Does a catalog rule apply to a product type? One definition for the rules page (phase 07) and the tests.
//   `applies_to: { audited: false }`      only product types that are not audited
//   `applies_to: { price_method: <m> }`   only audited product types whose price method is <m>
//   no `applies_to`                       every audited product type (the rules every product goes through)

import type { ProductType } from '../standard/schemas-product-type';
import type { CatalogRule } from './catalog-schema';

export function ruleAppliesTo(rule: Pick<CatalogRule, 'applies_to'>, productType: Pick<ProductType, 'audited' | 'price'>): boolean {
  const at = rule.applies_to;
  if (at === undefined) return productType.audited;
  if ('audited' in at) return !productType.audited;
  return productType.audited && productType.price?.method === at.price_method;
}
