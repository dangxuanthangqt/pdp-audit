// The result rows of a page → the places a person edits what each row's check read, worked out once per
// (configuration, check item) pair on the server, so the browser never loads the catalog. Pure: the catalog and the product
// types are passed in. Only rows a person would act on get an entry (`hasRuleLink`).

import { hasRuleLink, ruleLinkKey } from './rule-link-key';
import { resolveRuleTargets, type RuleTarget, type RuleTargetSource } from './resolve-rule-targets';

export { ruleLinkKey };

/** Targets per `ruleLinkKey`; a key with an empty list is a row that has no editable rule (the rule is fixed in the app). */
export type RuleLinkMap = Readonly<Record<string, readonly RuleTarget[]>>;

/** A loader's data with the links of its rows added as one new field. */
export type WithRuleLinks<T> = T & { readonly ruleLinks: RuleLinkMap };

export function ruleLinksForRows(rows: Iterable<{ configuration: string; item: string; status: string }>, source: RuleTargetSource): RuleLinkMap {
  const links: Record<string, readonly RuleTarget[]> = {};
  for (const { configuration, item, status } of rows) {
    // No configuration (a product Odoo does not know): there is no type to edit and none to add a rule for.
    if (!hasRuleLink(status) || !configuration.trim()) continue;
    const key = ruleLinkKey(configuration, item);
    if (!(key in links)) links[key] = resolveRuleTargets({ checkItem: item, configuration }, source);
  }
  return links;
}
