// The rule source used when the caller names none (phase 06: `loadAllRules()` without `source`). In the app: the
// app's own source, which the caller passes in (the rule tables of the app database). Under the tests: whatever
// tests/helpers/use-imported-rule-source.ts (a Vitest setup file) registered, built lazily on first use and kept for
// the test file. Under Vitest (`VITEST` is set in its workers) or once a test registered (or cleared) a factory, asking
// for the default without one is an error: a test never falls back to the real ./data database, not even from a module
// re-imported after `vi.resetModules()`. No database import here: the setup file loads this module in every test file.

import type { RuleSource } from './rule-source';

export type RuleSourceFactory = () => RuleSource;

let testMode = false;
let factory: RuleSourceFactory | null = null;
let built: RuleSource | null = null;

/** Test setup only: the default source of this test file (null: none, asking for it throws). */
export function setDefaultRuleSourceForTests(next: RuleSourceFactory | null): void {
  testMode = true;
  factory = next;
  built = null;
}

/** The test source under the tests; `appSource()` otherwise (phase 06 passes the app database source). */
export function getDefaultRuleSource(appSource: RuleSourceFactory): RuleSource {
  if (!testMode && !process.env.VITEST) return appSource();
  if (!factory) {
    throw new Error('No default rule source in this test: pass a rule source explicitly, or keep tests/helpers/use-imported-rule-source.ts in setupFiles (tests never read ./data/pdp-audit.db).');
  }
  return (built ??= factory());
}
