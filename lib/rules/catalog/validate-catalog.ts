// Checks on the whole catalog: what one rule must satisfy (its schema) and what only the set can show. Takes parsed
// rules, knows nothing about files. Unit of a problem: `catalog/<ID>`; a problem of the set itself (an item or a price
// method nobody describes) has unit `WHOLE_CATALOG_UNIT` and a path naming it.

import { AUTO_CHECK_ITEMS } from '@/lib/domain/check-items';
import {
  CATALOG_APPLIES_TO_UNCOVERED,
  CATALOG_DUPLICATE_ID,
  CATALOG_DUPLICATE_ORDER,
  CATALOG_ITEM_UNCOVERED,
  catalogUnitKey,
  ruleIssuesFromZod,
  type RuleIssue,
} from '../rule-issue';
import { PRICE_METHODS } from '../standard/schemas-product-type-price';
import { CatalogRule } from './catalog-schema';
import { WHOLE_CATALOG_UNIT } from './catalog-units';

const error = (code: string, unit: string, path: string, message: string): RuleIssue => ({ severity: 'error', code, unit, path, message });

function duplicates(rules: readonly CatalogRule[]): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const ids = new Set<string>();
  const orders = new Set<string>();
  for (const r of rules) {
    const unit = catalogUnitKey(r.id);
    if (ids.has(r.id)) issues.push(error(CATALOG_DUPLICATE_ID, unit, 'id', `code ${r.id} is used by more than one rule`));
    ids.add(r.id);
    const at = `${r.area}/${r.order}`;
    if (orders.has(at)) issues.push(error(CATALOG_DUPLICATE_ORDER, unit, 'order', `order ${r.order} is used twice in area '${r.area}'`));
    orders.add(at);
  }
  return issues;
}

function coverage(rules: readonly CatalogRule[]): RuleIssue[] {
  const active = rules.filter((r) => r.status === 'active');
  const issues: RuleIssue[] = [];
  for (const item of AUTO_CHECK_ITEMS) {
    if (!active.some((r) => r.check_items.includes(item))) {
      issues.push(error(CATALOG_ITEM_UNCOVERED, WHOLE_CATALOG_UNIT, `check_items.${item}`, `no active rule describes check item '${item}'`));
    }
  }
  for (const method of PRICE_METHODS) {
    if (!active.some((r) => r.applies_to && 'price_method' in r.applies_to && r.applies_to.price_method === method)) {
      issues.push(error(CATALOG_APPLIES_TO_UNCOVERED, WHOLE_CATALOG_UNIT, 'applies_to', `no active rule applies to price method '${method}'`));
    }
  }
  if (!active.some((r) => r.applies_to && 'audited' in r.applies_to)) {
    issues.push(error(CATALOG_APPLIES_TO_UNCOVERED, WHOLE_CATALOG_UNIT, 'applies_to', "no active rule applies to product types that are not audited"));
  }
  return issues;
}

export function validateCatalog(rules: readonly CatalogRule[]): RuleIssue[] {
  const perRule = rules.flatMap((r) => {
    const res = CatalogRule.safeParse(r);
    return res.success ? [] : ruleIssuesFromZod(res.error, { unit: catalogUnitKey(r.id) });
  });
  return [...perRule, ...duplicates(rules), ...coverage(rules)];
}
