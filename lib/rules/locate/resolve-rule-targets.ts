// From a result ("this check item of this product configuration") to the places a person edits what that check reads.
// The catalog already says which parameters each check reads (`params`) and which price methods it applies to, so nothing is
// listed by hand here. Pure: the catalog and the product types are passed in (the page loads them once).

import type { CatalogRule } from '../catalog/catalog-schema';
import { ruleAppliesTo } from '../catalog/rule-applies-to';
import { productTypeSlug } from '../standard/product-type-slug';
import type { SharedUnitName } from '../standard/schemas-shared';
import type { ProductType } from '../standard/schemas-product-type';
import { ruleParamField } from './rule-param-field';

/** A profile section or a key of a shared group to edit, or (a configuration with no profile yet) the add-profile page. */
export type RuleTarget =
  | { readonly kind: 'profile'; /** slug of the profile */ readonly unit: string; readonly field: string; readonly ruleId: string }
  | { readonly kind: 'shared'; readonly unit: SharedUnitName; readonly field: string; readonly ruleId: string }
  | { readonly kind: 'new-profile'; readonly configuration: string; readonly ruleId: string };

export interface RuleTargetSource {
  /** In catalog order (area, then order): within a kind, the order of the targets follows it. */
  readonly catalog: readonly CatalogRule[];
  readonly productTypes: readonly Pick<ProductType, 'configuration' | 'audited' | 'price'>[];
}

/** A configuration with no profile is judged like an audited one with no price method: only the rules that apply to every product count. */
const NO_PROFILE_YET = { audited: true, price: undefined } as const;

export function resolveRuleTargets(input: { checkItem: string; configuration: string }, source: RuleTargetSource): RuleTarget[] {
  const profile = source.productTypes.find((p) => p.configuration === input.configuration);
  const reading = source.catalog.filter((rule) => (rule.check_items as readonly string[]).includes(input.checkItem));
  const forProfile = (rule: CatalogRule) => ruleAppliesTo(rule, profile ?? NO_PROFILE_YET);

  if (!profile) {
    // What the profile would hold is what a new profile is for: any rule of the item that reads a section of it.
    const readsProfile = reading.find((rule) => rule.params.some((param) => ruleParamField(param)?.kind === 'profile'));
    if (readsProfile) return [{ kind: 'new-profile', configuration: input.configuration, ruleId: readsProfile.id }];
  }

  const slug = productTypeSlug(input.configuration);
  const targets = new Map<string, RuleTarget>();
  for (const rule of reading.filter(forProfile)) {
    for (const param of rule.params) {
      const field = ruleParamField(param);
      if (!field || (field.kind === 'profile' && !profile)) continue;
      const key = field.kind === 'profile' ? `profile:${field.field}` : `shared:${field.unit}.${field.field}`;
      if (targets.has(key)) continue;
      targets.set(key, field.kind === 'profile' ? { kind: 'profile', unit: slug, field: field.field, ruleId: rule.id } : { kind: 'shared', unit: field.unit, field: field.field, ruleId: rule.id });
    }
  }
  // The profile's own field before a shared setting. `sort` is stable, so the catalog order holds within each kind.
  return [...targets.values()].sort((a, b) => Number(a.kind === 'shared') - Number(b.kind === 'shared'));
}
