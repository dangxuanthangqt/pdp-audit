// Today's real rules for the tests: rules/rules-seed.json (the rules exported from the database at the cutover, the
// seed of an empty database), read like the app reads it (lib/rules/import/rules-seed.ts). Read once per test file,
// a fresh copy per call (callers may change it).

import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import { formatIssue } from '@/lib/rules/rule-issue';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';

let seed: StandardRuleData | undefined;

export function seedRuleModel(): StandardRuleData {
  if (!seed) {
    const res = readRulesSeed(process.cwd());
    if ('issues' in res) throw new Error(`rules/rules-seed.json does not read:\n${res.issues.map(formatIssue).join('\n')}`);
    seed = res.data;
  }
  return structuredClone(seed);
}
