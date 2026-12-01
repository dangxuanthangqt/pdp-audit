// Configurations the Odoo products use that no product type covers (CONFIGURATION_WITHOUT_PROFILE): their products get
// no price or name rule. Needs the Odoo products, so it is not part of validateRuleSet (no database there): the caller
// (the rules page, phase 07) reads the configurations from `odoo_products` and passes them in. The configuration has
// no unit: the issue is on WHOLE_RULES_UNIT with path = the configuration (rule-issue.ts).

import { CONFIGURATION_WITHOUT_PROFILE, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import { checkIssue } from './issue-severity';
import type { ProductType } from './schemas-product-type';

/** One warning per distinct configuration (in the order given) that is neither empty nor a product type's. */
export function configurationsWithoutProfile(
  productTypes: readonly Pick<ProductType, 'configuration'>[],
  configurations: Iterable<string | null | undefined>,
): RuleIssue[] {
  const known = new Set(productTypes.map((p) => p.configuration));
  const issues: RuleIssue[] = [];
  for (const cfg of configurations) {
    if (!cfg || known.has(cfg)) continue;
    known.add(cfg);
    const message = `Odoo products use configuration ${JSON.stringify(cfg)}, which has no product type: their price and name get NO_REFERENCE`;
    issues.push(checkIssue(CONFIGURATION_WITHOUT_PROFILE, WHOLE_RULES_UNIT, cfg, message));
  }
  return issues;
}
