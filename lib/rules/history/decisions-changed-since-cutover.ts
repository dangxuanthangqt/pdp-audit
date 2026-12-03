// RULE_WITHOUT_DECISION is only counted (info), except for what was changed IN THE APP on or after the cutover date
// (issue-severity.ts RULES_CUTOVER_DATE): such an entry without a decision is a warning. Read from the history: the
// changes of change sets the seed cannot rebuild (not seed, python-sync, upgrade) at or after that date. A change covers
// an issue when it is the entry itself, one of the entry's own fields, or the whole list or unit above it; a field
// inside a nested list entry (`[key=…]` below the entry) is that entry's business, not its parent's.

import { and, eq, gte, notInArray } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleChanges, ruleChangeSets } from '@/lib/db/schema/rules';
import { RULE_WITHOUT_DECISION, type RuleIssue } from '../rule-issue';
import { RULES_CUTOVER_DATE, RULES_SOURCE_OF_TRUTH, type RulesSourceOfTruth } from '../standard/issue-severity';
import { REBUILDABLE_RULE_SOURCES } from './write-rule-change-set';

/** One changed path of the history (`unit`, rule-path.ts `path`; '' = the whole unit). */
export interface ChangedRulePath {
  readonly unit: string;
  readonly path: string;
}

/** The paths changed in the app on or after `since` (default the cutover date). */
export function readAppChangesSince(h: Pick<DbHandle, 'db'>, since: string = RULES_CUTOVER_DATE): ChangedRulePath[] {
  return h.db
    .selectDistinct({ unit: ruleChanges.unit, path: ruleChanges.path })
    .from(ruleChanges)
    .innerJoin(ruleChangeSets, eq(ruleChangeSets.id, ruleChanges.changeSetId))
    .where(and(gte(ruleChangeSets.at, since), notInArray(ruleChangeSets.source, [...REBUILDABLE_RULE_SOURCES])))
    .all();
}

/** `outer` is `inner` or a path above it ('' is above everything). */
const isAtOrAbove = (outer: string, inner: string): boolean =>
  outer === '' || outer === inner || (inner.startsWith(outer) && (inner[outer.length] === '.' || inner[outer.length] === '['));
/** A list entry keyed by a field (`[size=3]`), not a word of a word list (`[=word]`). */
const NESTED_ENTRY = /\[(?!=)/;

export function covers(change: string, entry: string): boolean {
  if (isAtOrAbove(change, entry)) return true;
  return isAtOrAbove(entry, change) && !NESTED_ENTRY.test(change.slice(entry.length));
}

/** RULE_WITHOUT_DECISION as a warning where the app changed the entry since the cutover (only once the app is the source). */
export function raiseDecisionsChangedSinceCutover(
  issues: readonly RuleIssue[], changed: readonly ChangedRulePath[], source: RulesSourceOfTruth = RULES_SOURCE_OF_TRUTH,
): RuleIssue[] {
  if (source !== 'app' || changed.length === 0) return [...issues];
  return issues.map((i) => {
    if (i.code !== RULE_WITHOUT_DECISION || i.severity !== 'info') return i;
    const hit = changed.some((c) => c.unit === i.unit && covers(c.path, i.path));
    return hit ? { ...i, severity: 'warning' } : i;
  });
}
