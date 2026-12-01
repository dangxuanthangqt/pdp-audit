// Test support for the compile tests: the old loaders on one directory, an order-sensitive view of their values, and a
// walk over every nested object.

import path from 'node:path';
import type { RuleSet } from '@/lib/rules/load-all-rules';
import { LEGACY_RULE_COPIES as R } from '@/lib/rules/legacy/legacy-rule-copies';
import * as legacy from '@/lib/rules/legacy/load-legacy-rule-files';

/** Order-sensitive view: object keys, Map entries and array items in order; `undefined` stays visible. */
export { canonicalRuleDump as dump } from '../../helpers/canonical-rule-dump';

/** What the old loaders return for the 9 files of one directory (the default paths when `dir` is undefined). */
export function loadLegacy(dir?: string): RuleSet {
  const f = (rel: string) => (dir ? path.join(dir, path.basename(rel)) : rel);
  return {
    retailPrices: legacy.loadLegacyRetailPrices(f(R.retailPrices)),
    bundlePrices: legacy.loadLegacyBundlePrices(f(R.bundlePrices)),
    namingRules: legacy.loadLegacyNamingRules(f(R.namingRules)),
    recipientAliases: legacy.loadLegacyRecipientAliases(f(R.recipientAliases)),
    descriptionRules: legacy.loadLegacyDescriptionRules(f(R.descriptionRules)),
    settings: legacy.loadLegacySettings(f(R.settings)),
    odooColumns: legacy.loadLegacyOdooColumnsFile(f(R.odooColumns)).columns,
    seasons: legacy.loadLegacySeasons(f(R.seasons)),
    collectionChildren: legacy.loadLegacyCollectionChildren(f(R.collectionChildren)),
  };
}

export function walk(v: unknown, visit: (x: object) => void): void {
  if (v === null || typeof v !== 'object') return;
  visit(v);
  for (const x of v instanceof Map ? v.values() : Object.values(v)) walk(x, visit);
}
