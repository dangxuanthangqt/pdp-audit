// Checks on the product types themselves: a missing price or name rule, no display group, and the product types that
// are not audited against the code's own list of skipped configurations. Pure: takes product types with their unit key.

import { SKIP_CONFIGURATIONS } from '@/lib/domain/skip-configurations';
import { NO_NAME_RULE, NO_PRICE_RULE, PROFILE_UNGROUPED, SKIP_LIST_MISMATCH, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import type { CompileProductType } from './compile-price-rules';
import { checkIssue } from './issue-severity';

const SKIP_LIST = 'SKIP_CONFIGURATIONS (lib/domain/skip-configurations.ts)';

/** One product type: no display group; audited but without a price or name rule (its products get NO_REFERENCE). */
export function validateProfile({ product: p, unit }: CompileProductType): RuleIssue[] {
  const issues: RuleIssue[] = [];
  if (p.group === 'ungrouped') issues.push(checkIssue(PROFILE_UNGROUPED, unit, 'group', 'no display group yet (shown as ungrouped on the rules page)'));
  if (!p.audited) return issues;
  if (!p.price) issues.push(checkIssue(NO_PRICE_RULE, unit, 'price', 'audited, but no price rule: its products get NO_REFERENCE'));
  if (!p.name) issues.push(checkIssue(NO_NAME_RULE, unit, 'name', 'audited, but no name rule: its titles get NO_REFERENCE'));
  return issues;
}

/**
 * The product types that are not audited must be exactly SKIP_CONFIGURATIONS: the checks skip those configurations by
 * that list, and the compiled rules skip the ones marked here. Python runs with a difference, so it is a warning until
 * the cutover. A listed configuration without a product type has no unit: WHOLE_RULES_UNIT, path = the configuration.
 */
export function validateSkipList(profiles: readonly CompileProductType[]): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const byConfiguration = new Map(profiles.map((pt) => [pt.product.configuration, pt]));
  for (const { product: p, unit } of profiles) {
    const skipped = SKIP_CONFIGURATIONS.has(p.configuration);
    if (!p.audited && !skipped) {
      issues.push(checkIssue(SKIP_LIST_MISMATCH, unit, 'audited', `not audited here, but ${JSON.stringify(p.configuration)} is not in ${SKIP_LIST}: the two lists must match`));
    } else if (p.audited && skipped) {
      issues.push(checkIssue(SKIP_LIST_MISMATCH, unit, 'audited', `audited here, but the checks skip ${JSON.stringify(p.configuration)} (${SKIP_LIST}): the two lists must match`));
    }
  }
  for (const cfg of SKIP_CONFIGURATIONS) {
    if (byConfiguration.has(cfg)) continue;
    const message = `${JSON.stringify(cfg)} is in ${SKIP_LIST} but has no product type: add it, not audited`;
    issues.push(checkIssue(SKIP_LIST_MISMATCH, WHOLE_RULES_UNIT, cfg, message));
  }
  return issues;
}
