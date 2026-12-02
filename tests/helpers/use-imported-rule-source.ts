// Vitest setup file (vitest.config.ts `sharedOptions.test.setupFiles`, so `npm test` and `test:ported` both run it):
// the default rule source of every test file is the seed of the rules (rules/rules-seed.json, tests/helpers/seed-rule-model.ts),
// in memory, built lazily on the first `getDefaultRuleSource(...)` of the file (Vitest isolates modules per file). Like the Python
// conftest, tests do not read the real bubble list: `shared/collection-children` is empty (the environment variable
// that pointed it at a file was retired in phase 06). Tests never touch ./data/pdp-audit.db and never run
// ensureRulesSeeded (only its own tests do).

import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import type { RuleSource } from '@/lib/rules/sources/rule-source';
import { seedRuleModel } from './seed-rule-model';

/** The factory this setup registers; a test that registers another source restores it with this. */
export function importedRuleSource(): RuleSource {
  const data = seedRuleModel();
  return createModelRuleSource({ ...data, shared: { ...data.shared, 'collection-children': { parents: [] } } }, { id: 'model:rules-seed' });
}

setDefaultRuleSourceForTests(importedRuleSource);
