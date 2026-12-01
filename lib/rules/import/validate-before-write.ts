// The check an imported model must pass before it is written to the database (nothing is written otherwise). Today:
// the model must compile to the old rule files (unknown pattern set, repeated keys, a shape the old schemas refuse).
// Phase 05 replaces the body with its whole-set validation (`validateRuleSet`, blocking issues only).

import type { RuleIssue } from '../rule-issue';
import { compileStandardRules, StandardRuleCompileError } from '../standard/compile-standard-rules';
import type { StandardRuleData } from '../standard/standard-rule-data';

export function blockingIssuesBeforeWrite(data: StandardRuleData): RuleIssue[] {
  try {
    compileStandardRules(data);
    return [];
  } catch (err) {
    if (err instanceof StandardRuleCompileError) return [...err.issues];
    throw err;
  }
}
