// Units changed on screen (an edit, an undo, a product type created from a new Odoo value) → parsed values for the
// merge, with the same unit parsers as a file and the database (parse-standard-units.ts). And which issues of the whole
// set concern those units: the rule of validateUnitChange (validate-unit-change.ts) for several units at once — the
// units themselves (old and new key of a renamed product type), any `compiled/<file>` issue (a compiler bug blocks
// every check), the configuration-level issues of their old or new configuration, and a cross-unit issue that names
// one of them in `related`.

import { productTypeUnitKey, UNIT_SCHEMA_INVALID, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import { parseProductType, parseSharedUnit } from '../standard/parse-standard-units';
import { productTypeSlug } from '../standard/product-type-slug';
import type { ProductType } from '../standard/schemas-product-type';
import type { StandardRuleData } from '../standard/standard-rule-data';
import type { MergeUnit } from './merge-rule-file';

export interface ChangedUnit {
  readonly unit: string;
  /** The new value; `null` removes a product type. */
  readonly value: unknown;
}

const PRODUCT_TYPES = 'product-types/';
const SHARED = 'shared/';
const COMPILED = 'compiled/';
const refused = (unit: string, message: string) => ({ issues: [{ severity: 'error', code: UNIT_SCHEMA_INVALID, unit, path: '', message } satisfies RuleIssue] });
const keyOf = (configuration: string): string => productTypeUnitKey(productTypeSlug(configuration));

export function parseChangedUnit({ unit, value }: ChangedUnit): { value: MergeUnit['value'] } | { issues: RuleIssue[] } {
  if (unit.startsWith(SHARED)) {
    if (value === null) return refused(unit, 'a shared unit cannot be removed');
    // An unknown name is refused by parseSharedUnit; a known one parses with that unit's schema.
    return parseSharedUnit(unit.slice(SHARED.length), value) as { value: MergeUnit['value'] } | { issues: RuleIssue[] };
  }
  if (unit.startsWith(PRODUCT_TYPES)) return value === null ? { value: null } : parseProductType(value, unit);
  return refused(unit, `only ${PRODUCT_TYPES}<slug> and ${SHARED}<name> units can be changed`);
}

/** Does an issue of the whole set concern the changed units? `parsed`: the units that parsed. */
export function concernsChangedUnits(base: StandardRuleData, parsed: readonly MergeUnit[]): (issue: RuleIssue) => boolean {
  const keys = new Set<string>();
  const configurations = new Set<string>();
  for (const { unit, value } of parsed) {
    keys.add(unit);
    const before = base.productTypes.find((p) => keyOf(p.configuration) === unit);
    if (before) configurations.add(before.configuration);
    if (unit.startsWith(PRODUCT_TYPES) && value !== null) {
      const { configuration } = value as ProductType;
      keys.add(keyOf(configuration));
      configurations.add(configuration);
    }
  }
  return (issue) =>
    keys.has(issue.unit) ||
    issue.unit.startsWith(COMPILED) ||
    (issue.unit === WHOLE_RULES_UNIT && configurations.has(issue.path)) ||
    (issue.related ?? []).some((r) => keys.has(r));
}
