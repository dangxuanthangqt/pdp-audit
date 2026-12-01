// Test support for the compile tests: the old loaders on one directory, an order-sensitive view of their values, and a
// walk over every nested object.

import path from 'node:path';
import type { RuleSet } from '@/lib/rules/load-all-rules';
import * as legacy from '@/lib/rules/rule-sets';

/** Order-sensitive view: object keys, Map entries and array items in order; `undefined` stays visible. */
export function dump(v: unknown): unknown {
  if (v === undefined) return '<undefined>';
  if (v instanceof Map) return { '<Map>': [...v].map(([k, x]) => [k, dump(x)]) };
  if (Array.isArray(v)) return v.map(dump);
  if (v !== null && typeof v === 'object') return { '<keys>': Object.entries(v).map(([k, x]) => [k, dump(x)]) };
  return v;
}

/** What the old loaders return for the 9 files of one directory (the default paths when `dir` is undefined). */
export function loadLegacy(dir?: string): RuleSet {
  const f = (rel: string) => (dir ? path.join(dir, path.basename(rel)) : rel);
  const R = legacy.RULE_FILES;
  return {
    retailPrices: legacy.loadRetailPricesFile(f(R.retailPrices)),
    bundlePrices: legacy.loadBundlePrices(f(R.bundlePrices)),
    namingRules: legacy.loadNamingRules(f(R.namingRules)),
    recipientAliases: legacy.loadRecipientAliases(f(R.recipientAliases)),
    descriptionRules: legacy.loadDescriptionRules(f(R.descriptionRules)),
    settings: legacy.loadSettings(f(R.settings)),
    odooColumns: legacy.loadOdooColumns(f(R.odooColumns)),
    seasons: legacy.loadSeasonsConfig(f(R.seasons)),
    collectionChildren: legacy.loadCollectionChildren(f(R.collectionChildren)),
  };
}

export function walk(v: unknown, visit: (x: object) => void): void {
  if (v === null || typeof v !== 'object') return;
  visit(v);
  for (const x of v instanceof Map ? v.values() : Object.values(v)) walk(x, visit);
}
