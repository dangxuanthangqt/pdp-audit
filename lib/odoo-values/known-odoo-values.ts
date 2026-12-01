// What the current rules already know of each tracked Odoo field (tracked-odoo-fields.ts), derived at comparison
// time from the parsed units, never stored. And whether the rules can be trusted for that: a new value is recorded only
// when every unit it is compared with loaded (review W7: broken rules or RULES_STALE → nothing recorded, the job says so).

import { casefold } from '@/lib/py-compat/casefold';
import { WHOLE_RULES_UNIT, type RuleIssue } from '@/lib/rules/rule-issue';
import type { LoadRulesResult } from '@/lib/rules/load-all-rules';
import { textValue } from '@/lib/rules/decision-schema';
import type { ParsedRuleUnits } from '@/lib/rules/sources/rule-source';
import { isBlockingIssue } from '@/lib/rules/standard/issue-severity';
import { TRACKED_FIELD_RULES, type TrackedOdooField } from './tracked-odoo-fields';

export interface KnownOdooValues {
  /** Does a rule name this value (product type, recipient, occasion or excluded season word)? */
  isKnown(field: TrackedOdooField, value: string): boolean;
}

/** The rule units the known values come from (with `rules` itself: RULES_STALE, RULES_EMPTY). */
export const ODOO_VALUES_SHARED_UNITS = ['shared/recipients', 'shared/seasons'] as const;

/** Known values from whatever units parsed (a missing unit knows nothing). */
export function knownOdooValues(units: ParsedRuleUnits): KnownOdooValues {
  const configurations = new Set(units.productTypes.map((p) => p.configuration));
  const recipients = new Set((units.shared.recipients?.recipients ?? []).map((r) => casefold(r.recipient)));
  const seasons = units.shared.seasons;
  const occasions = new Set([...(seasons?.occasions ?? []).map((o) => o.occasion), ...(seasons?.excluded ?? []).map(textValue)]);
  return {
    isKnown(field, value) {
      const rule = TRACKED_FIELD_RULES[field];
      if (rule.knownFrom === 'product-types') return configurations.has(value);
      if (rule.knownFrom === 'recipients') return recipients.has(casefold(value));
      if (rule.knownFrom === 'seasons') return occasions.has(value);
      return false;
    },
  };
}

const neededUnit = (unit: string): boolean =>
  unit === WHOLE_RULES_UNIT || unit.startsWith('product-types/') || (ODOO_VALUES_SHARED_UNITS as readonly string[]).includes(unit);

/**
 * Why new Odoo values must not be recorded now: the blocking issues of the units the comparison needs (any product
 * type, shared/recipients, shared/seasons) or of the rules as a whole (RULES_STALE, RULES_EMPTY, …). Empty = record.
 */
export function odooValuesRuleBlock(loaded: Pick<LoadRulesResult, 'issues' | 'model'>): RuleIssue[] {
  const blocking = loaded.issues.filter((i) => isBlockingIssue(i) && neededUnit(i.unit));
  if (blocking.length) return blocking;
  const missing = ODOO_VALUES_SHARED_UNITS.filter((u) => loaded.model.units.shared[u.slice('shared/'.length) as 'recipients' | 'seasons'] === undefined);
  return missing.map((unit) => ({ severity: 'error', code: 'UNIT_MISSING', unit, path: '', message: 'the unit is not there to read' }));
}
