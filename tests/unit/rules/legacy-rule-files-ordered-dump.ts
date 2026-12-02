// Test support for the compile tests: the old-format files of one fixture directory read with the old schemas (what the
// compiler must give back), an order-sensitive view of their values, and a walk over every nested object.

import path from 'node:path';
import type { RuleSet } from '@/lib/rules/load-all-rules';
import { loadRuleFile } from '@/lib/rules/load-rule-file';
import { CollectionChildrenFile, OdooColumnsFile, SeasonsFile, SettingsFile } from '@/lib/rules/schemas-config';
import { DescriptionRulesFile } from '@/lib/rules/schemas-description';
import { NamingRulesFile, RecipientAliasesFile } from '@/lib/rules/schemas-naming';
import { BundlePricesFile, RetailPricesFile } from '@/lib/rules/schemas-price';

/** Order-sensitive view: object keys, Map entries and array items in order; `undefined` stays visible. */
export { canonicalRuleDump as dump } from '../../helpers/canonical-rule-dump';

/** The 9 old-format files of `dir` (file names as the original tool had them), read with the old schemas. */
export function loadLegacy(dir: string): RuleSet {
  const f = (name: string) => path.join(dir, name);
  return {
    retailPrices: loadRuleFile(f('retail_prices.yaml'), RetailPricesFile),
    bundlePrices: loadRuleFile(f('bundle_prices.yaml'), BundlePricesFile),
    namingRules: loadRuleFile(f('naming_rules.yaml'), NamingRulesFile),
    recipientAliases: loadRuleFile(f('recipient_aliases.yaml'), RecipientAliasesFile),
    descriptionRules: loadRuleFile(f('description_rules.yaml'), DescriptionRulesFile),
    settings: loadRuleFile(f('settings.yaml'), SettingsFile),
    odooColumns: loadRuleFile(f('odoo_columns.yaml'), OdooColumnsFile).columns,
    seasons: loadRuleFile(f('seasons.yaml'), SeasonsFile),
    collectionChildren: loadRuleFile(f('collection_children.yaml'), CollectionChildrenFile),
  };
}

export function walk(v: unknown, visit: (x: object) => void): void {
  if (v === null || typeof v !== 'object') return;
  visit(v);
  for (const x of v instanceof Map ? v.values() : Object.values(v)) walk(x, visit);
}
