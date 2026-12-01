// Vitest setup file (vitest.config.ts `sharedOptions.test.setupFiles`, so `npm test` and `test:ported` both run it):
// the default rule source of every test file is the importer's model of the Python copies of this checkout, in memory,
// built lazily on the first `getDefaultRuleSource(...)` of the file (Vitest isolates modules per file). Like the Python
// conftest, tests do not read the real bubble list: `shared/collection-children` is empty (the environment variable
// that pointed it at a file was retired in phase 06). Tests never touch ./data/pdp-audit.db and never run
// ensureRulesCurrent (only its own tests do).

import { importRulesFromPythonCopies } from '@/lib/rules/import/import-rules-from-python-copies';
import { formatIssue } from '@/lib/rules/rule-issue';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import type { RuleSource } from '@/lib/rules/sources/rule-source';

/** The factory this setup registers; a test that registers another source restores it with this. */
export function importedRuleSource(): RuleSource {
  const res = importRulesFromPythonCopies(process.cwd());
  if (!res.data) throw new Error(`The Python copies do not import (npm run rules:check):\n${res.issues.map(formatIssue).join('\n')}`);
  return createModelRuleSource({ ...res.data, shared: { ...res.data.shared, 'collection-children': { parents: [] } } }, { id: 'model:imported-python-copies' });
}

setDefaultRuleSourceForTests(importedRuleSource);
