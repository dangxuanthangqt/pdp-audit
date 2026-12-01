// Checks across units: the catalog (repo) against the rules data, and the product types against each other.
//   NAME_PATTERN_OVERLAP     one title pattern in two product types that do not share it through one pattern set
//   CATALOG_PARAM_DANGLING   an active rule names `shared:<unit>.<key>` and that key has no value
//   UNUSED_SHARED_PARAM      a shared key with a value that no active rule names
//   PRICE_METHOD_RULE        a price method in use without exactly one active PRICE-REF-* rule (other PRICE-* rules,
//                            e.g. PRICE-MAIN-SINGLE-ITEM-PACK, may share a method)
// Each issue lists in `related` the other units it involves (shared/naming when a pattern comes from a pattern set),
// so validateUnitChange finds it from either side. Paths: keyedIssuePath (rule-path.ts grammar).

import { parseCatalogParam, sharedUnitKeys } from '../catalog/catalog-params';
import type { CatalogRule } from '../catalog/catalog-schema';
import { WHOLE_CATALOG_UNIT } from '../catalog/catalog-units';
import { keyedIssuePath } from '../history/keyed-issue-path';
import {
  CATALOG_PARAM_DANGLING,
  catalogUnitKey,
  NAME_PATTERN_OVERLAP,
  PRICE_METHOD_RULE,
  sharedUnitKey,
  UNUSED_SHARED_PARAM,
  type RuleIssue,
} from '../rule-issue';
import type { CompileProductType } from './compile-price-rules';
import { checkIssue } from './issue-severity';
import { PRICE_METHODS } from './schemas-product-type-price';
import { SHARED_UNIT_NAMES, type NamingShared, type SharedParams, type SharedUnitName } from './schemas-shared';

/** Inputs of loading data (the Odoo export, the bubbles of the catalog job), not of a check: no rule names them. */
const UNITS_READ_BY_NO_RULE: ReadonlySet<SharedUnitName> = new Set(['odoo-columns', 'collection-children']);
/**
 * Keys of a shared unit read by no check: the season job's operating values, and `excluded` (no code reads it today,
 * like Python; the new-Odoo-values report of phase 07 takes it as known occasion values).
 */
const KEYS_READ_BY_NO_RULE: Readonly<Partial<Record<SharedUnitName, readonly string[]>>> = {
  seasons: ['lookahead_days', 'membership_max_age_hours', 'calendar_max_age_days', 'excluded'],
};

const activeRules = (catalog: readonly CatalogRule[]) => catalog.filter((r) => r.status === 'active');

/** `[unit, key, index of the param]` of every `shared:` param of a rule. */
function sharedParams(rule: CatalogRule): [SharedUnitName, string, number][] {
  return rule.params.flatMap((param, i) => {
    const p = parseCatalogParam(param);
    return 'error' in p || p.kind !== 'shared' ? [] : [[p.unit, p.key, i] as [SharedUnitName, string, number]];
  });
}

const valueOf = (shared: SharedParams, unit: SharedUnitName, key: string): unknown => (shared[unit] as Record<string, unknown>)[key];

function catalogParams(catalog: readonly CatalogRule[], shared: SharedParams): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const named = new Set<string>();
  for (const rule of activeRules(catalog)) {
    for (const [unit, key, i] of sharedParams(rule)) {
      named.add(`${unit}.${key}`);
      if (valueOf(shared, unit, key) !== undefined) continue;
      const message = `${sharedUnitKey(unit)} has no value for ${key}`;
      issues.push(checkIssue(CATALOG_PARAM_DANGLING, catalogUnitKey(rule.id), keyedIssuePath(rule, ['params', i]), message, [sharedUnitKey(unit)]));
    }
  }
  for (const unit of SHARED_UNIT_NAMES) {
    if (UNITS_READ_BY_NO_RULE.has(unit)) continue;
    for (const key of sharedUnitKeys(unit)) {
      if (KEYS_READ_BY_NO_RULE[unit]?.includes(key) || named.has(`${unit}.${key}`) || valueOf(shared, unit, key) === undefined) continue;
      issues.push(checkIssue(UNUSED_SHARED_PARAM, sharedUnitKey(unit), keyedIssuePath(shared[unit], [key]), `no active catalog rule reads it (shared:${unit}.${key})`));
    }
  }
  return issues;
}

function priceMethodRules(catalog: readonly CatalogRule[], profiles: readonly CompileProductType[]): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const refRules = activeRules(catalog).filter((r) => r.id.startsWith('PRICE-REF-'));
  for (const method of PRICE_METHODS) {
    const units = profiles.filter(({ product: p }) => p.audited && p.price?.method === method).map((pt) => pt.unit);
    if (!units.length) continue;
    const rules = refRules.filter((r) => r.applies_to && 'price_method' in r.applies_to && r.applies_to.price_method === method);
    if (rules.length === 1) continue;
    const used = `price method ${method} (used by ${units.length} product type${units.length === 1 ? '' : 's'})`;
    const message = rules.length
      ? `${used} has ${rules.length} active PRICE-REF-* rules (${rules.map((r) => r.id).join(', ')}); expected one`
      : `${used} has no active PRICE-REF-* rule`;
    issues.push(checkIssue(PRICE_METHOD_RULE, WHOLE_CATALOG_UNIT, 'applies_to.price_method', message, [...rules.map((r) => catalogUnitKey(r.id)), ...units]));
  }
  return issues;
}

/** `[pattern, path]` of a product type's title patterns, with the pattern set they come from (if any). */
function titlePatterns({ product: p }: CompileProductType, naming: NamingShared): { set?: string; patterns: [string, string][] } {
  const n = p.audited ? p.name : undefined;
  if (n?.patterns) return { patterns: n.patterns.map((x, i) => [x, keyedIssuePath(p, ['name', 'patterns', i])]) };
  const sets = naming.pattern_sets ?? {};
  if (n?.pattern_set === undefined || !Object.hasOwn(sets, n.pattern_set)) return { patterns: [] }; // unknown set: UNKNOWN_PATTERN_SET
  return { set: n.pattern_set, patterns: sets[n.pattern_set]!.patterns.map((x) => [x, 'name.pattern_set']) };
}

function namePatternOverlaps(profiles: readonly CompileProductType[], naming: NamingShared): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const first = new Map<string, { unit: string; set?: string }>();
  for (const pt of profiles) {
    const { set, patterns } = titlePatterns(pt, naming);
    const reported = new Set<string>();
    for (const [pattern, path] of patterns) {
      const earlier = first.get(pattern);
      if (!earlier) {
        first.set(pattern, { unit: pt.unit, set });
        continue;
      }
      if (earlier.unit === pt.unit || (set !== undefined && earlier.set === set) || reported.has(pattern)) continue;
      reported.add(pattern);
      const message = `title pattern ${JSON.stringify(pattern)} is also used by ${earlier.unit}`;
      const viaSet = set !== undefined || earlier.set !== undefined ? [sharedUnitKey('naming')] : [];
      issues.push(checkIssue(NAME_PATTERN_OVERLAP, pt.unit, path, message, [earlier.unit, ...viaSet]));
    }
  }
  return issues;
}

/** Product types in compile order, each configuration once. */
export function validateReferences(catalog: readonly CatalogRule[], shared: SharedParams, profiles: readonly CompileProductType[]): RuleIssue[] {
  return [...namePatternOverlaps(profiles, shared.naming), ...catalogParams(catalog, shared), ...priceMethodRules(catalog, profiles)];
}
