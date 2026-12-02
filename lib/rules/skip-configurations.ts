// The Product Configurations that are not audited at all (Python `odoo_fields.SKIP_CONFIGURATIONS`, CLAUDE.md "Scope"):
// every check returns SKIPPED for them and they are left out of the peer-price and duplicate-title indexes. Since the
// cutover (plan 261201-1055 phase 09) the list is DERIVED from the rules: the product types with `audited: false`, so
// adding, switching or removing a product type that is not audited is a rule change, never a code change. For the seed
// it is exactly the six configurations the code listed before (tests/unit/rules/skip-configurations-from-rules.test.ts).
//
// Read it once per job or per page and pass it on (loops take a set, not a call per product): `skipConfigurationsOf`
// is cached per reading of the rules, `currentSkipConfigurations()` reads the rules the app runs on (loadAllRules).
// It uses the product types that parsed even while another unit blocks the checks (the views still show SKIPPED).

import { loadAllRules, type LoadRulesResult } from './load-all-rules';

const byReading = new WeakMap<LoadRulesResult, ReadonlySet<string>>();

/** The configurations of the product types with `audited: false` in this reading of the rules. */
export function skipConfigurationsOf(loaded: LoadRulesResult): ReadonlySet<string> {
  let skip = byReading.get(loaded);
  if (!skip) {
    skip = new Set(loaded.model.units.productTypes.filter((p) => !p.audited).map((p) => p.configuration));
    byReading.set(loaded, skip);
  }
  return skip;
}

/** The skip list of the rules the app runs on now. */
export const currentSkipConfigurations = (): ReadonlySet<string> => skipConfigurationsOf(loadAllRules());

/** `cfg in SKIP_CONFIGURATIONS` (a missing configuration is never skipped). */
export const isSkippedConfiguration = (configuration: string | null | undefined, skip: ReadonlySet<string> = currentSkipConfigurations()): boolean =>
  configuration != null && skip.has(configuration);
