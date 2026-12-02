// Checks on the product types themselves: a missing price or name rule, no display group. Pure: takes product types
// with their unit key. (Since the cutover the skip list is derived from `audited: false`, lib/rules/skip-configurations.ts,
// so there is no second list to compare with: SKIP_LIST_MISMATCH is gone.)

import { NO_NAME_RULE, NO_PRICE_RULE, PROFILE_UNGROUPED, type RuleIssue } from '../rule-issue';
import type { CompileProductType } from './compile-price-rules';
import { checkIssue } from './issue-severity';

/** One product type: no display group; audited but without a price or name rule (its products get NO_REFERENCE). */
export function validateProfile({ product: p, unit }: CompileProductType): RuleIssue[] {
  const issues: RuleIssue[] = [];
  if (p.group === 'ungrouped') issues.push(checkIssue(PROFILE_UNGROUPED, unit, 'group', 'no display group yet (shown as ungrouped on the rules page)'));
  if (!p.audited) return issues;
  if (!p.price) issues.push(checkIssue(NO_PRICE_RULE, unit, 'price', 'audited, but no price rule: its products get NO_REFERENCE'));
  if (!p.name) issues.push(checkIssue(NO_NAME_RULE, unit, 'name', 'audited, but no name rule: its titles get NO_REFERENCE'));
  return issues;
}
