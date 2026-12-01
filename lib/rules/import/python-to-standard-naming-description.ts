// naming_rules.yaml + description_rules.yaml → the `name` and `description` of each product type. Name rule shapes
// are those of the phase 02 survey (`patterns`, `note+patterns`, `rule: pass_all`, `rule: skip`); a configuration
// whose patterns come from a YAML anchor uses the pattern set of that name. The 4 Cover/Inside lists become one
// `cover_inside` value per product type: a configuration in two lists (order-dependent today) or a name that is no
// configuration at all (it would be dropped silently) is refused.

import { productTypeUnitKey, type RuleIssue } from '../rule-issue';
import type { DescriptionRules, NamingRules } from '../rule-sets';
import { productTypeSlug } from '../standard/product-type-slug';
import type { CoverInside } from '../standard/schemas-product-type';
import { COVER_INSIDE_CONFLICT, importError, SOURCE_SHAPE_UNKNOWN } from './import-issues';

type Obj = Record<string, unknown>;
type NamingRule = NamingRules['configurations'][string];

const NAME_SHAPES = new Set(['patterns', 'note+patterns', 'rule=pass_all', 'rule=skip']);
const nameShape = (rule: NamingRule): string =>
  Object.keys(rule).sort().map((k) => (k === 'rule' ? `rule=${rule.rule}` : k)).join('+');

/** The model `name` of an audited configuration (undefined: no naming rule, or a refused shape). */
export function nameOf(cfg: string, rule: NamingRule | undefined, patternSet: string | undefined, issues: RuleIssue[]): Obj | undefined {
  if (!rule || rule.rule === 'skip') return undefined;
  const shape = nameShape(rule);
  if (!NAME_SHAPES.has(shape)) {
    issues.push(importError(SOURCE_SHAPE_UNKNOWN, productTypeUnitKey(productTypeSlug(cfg)), 'name', `naming rule shape ${shape} is not in the surveyed table`));
    return undefined;
  }
  const note = rule.note === undefined ? {} : { note: rule.note };
  if (rule.rule === 'pass_all') return { rule: 'pass_all', ...note };
  return patternSet === undefined ? { patterns: [...rule.patterns!], ...note } : { pattern_set: patternSet, ...note };
}

const COVER_LISTS = {
  cover_inside_exempt: 'exempt',
  cover_inside_old_exempt: 'old_exempt',
  front_required: 'front',
  cover_inside_extra: 'required',
} as const satisfies Record<string, Exclude<CoverInside, 'auto'>>;

/** Configuration → its Cover/Inside value (only configurations listed in one of the 4 lists). */
export function coverInsideOf(desc: DescriptionRules, configurations: ReadonlySet<string>, issues: RuleIssue[]): Map<string, CoverInside> {
  const file = 'rules/description_rules.yaml';
  const found = new Map<string, (keyof typeof COVER_LISTS)[]>();
  for (const list of Object.keys(COVER_LISTS) as (keyof typeof COVER_LISTS)[]) {
    for (const cfg of desc[list] ?? []) {
      if (!configurations.has(cfg)) {
        issues.push(importError(SOURCE_SHAPE_UNKNOWN, file, list, `${JSON.stringify(cfg)} is not a configuration of retail_prices.yaml or naming_rules.yaml`));
        continue;
      }
      found.set(cfg, [...(found.get(cfg) ?? []), list]);
    }
  }
  const out = new Map<string, CoverInside>();
  for (const [cfg, lists] of found) {
    if (lists.length > 1) {
      const why = `in more than one Cover/Inside list (${lists.join(', ')}): decide which one in the original rule file`;
      issues.push(importError(COVER_INSIDE_CONFLICT, productTypeUnitKey(productTypeSlug(cfg)), 'description.cover_inside', why));
      continue;
    }
    out.set(cfg, COVER_LISTS[lists[0]!]);
  }
  return out;
}
