// What a future "Save" of one unit needs (phase 05; the edit screens are a later plan): parse the candidate with the
// unit's schema; if it parses, put it in a COPY of the model (a product type: replaced, added when the key is new,
// removed when the candidate is null), validate the whole set again (cheap), and return only the issues of that unit
// or of a cross-unit check whose `related` names it (e.g. DUPLICATE_CONFIGURATION with another product type,
// CATALOG_PARAM_DANGLING when a shared key still in use is removed). A product type renamed gets a new unit key: the
// issues of both keys come back. Issues of `compiled/<file>` (a compiler bug, every check blocked) always come back,
// and so do configuration-level issues (WHOLE_RULES_UNIT, path = the configuration) of the old or new configuration.

import { productTypeUnitKey, UNIT_SCHEMA_INVALID, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import { withSeverity } from './issue-severity';
import { parseProductType, parseSharedUnit } from './parse-standard-units';
import { productTypeSlug } from './product-type-slug';
import type { StandardRuleData } from './standard-rule-data';
import { validateRuleSet, type StandardRuleSet, type ValidateOptions } from './validate-standard-rules';

const PRODUCT_TYPES = 'product-types/';
const SHARED = 'shared/';
const COMPILED = 'compiled/';

/** `keys`: the unit keys concerned; `configurations`: the product type's configuration before and after. */
type Changed = { data: StandardRuleData; keys: Set<string>; configurations: Set<string> } | { issues: RuleIssue[] };

const refused = (unit: string, message: string): Changed => ({ issues: [{ severity: 'error', code: UNIT_SCHEMA_INVALID, unit, path: '', message }] });
const keyOf = (configuration: string): string => productTypeUnitKey(productTypeSlug(configuration));

function changeSharedUnit(data: StandardRuleData, unitKey: string, candidate: unknown): Changed {
  if (candidate === null) return refused(unitKey, 'a shared unit cannot be removed');
  const name = unitKey.slice(SHARED.length);
  const res = parseSharedUnit(name, candidate);
  if ('issues' in res) return res;
  // parseSharedUnit only succeeds for one of the 8 names, with that unit's schema.
  return { data: { ...data, shared: { ...data.shared, [name]: res.value } }, keys: new Set([unitKey]), configurations: new Set() };
}

function changeProductType(data: StandardRuleData, unitKey: string, candidate: unknown): Changed {
  const productTypes = [...data.productTypes];
  const at = productTypes.findIndex((p) => keyOf(p.configuration) === unitKey);
  const keys = new Set([unitKey]);
  const configurations = new Set(at >= 0 ? [productTypes[at]!.configuration] : []);
  if (candidate === null) {
    if (at >= 0) productTypes.splice(at, 1);
    return { data: { ...data, productTypes }, keys, configurations };
  }
  const res = parseProductType(candidate, unitKey);
  if ('issues' in res) return res;
  keys.add(keyOf(res.value.configuration));
  configurations.add(res.value.configuration);
  if (at >= 0) productTypes[at] = res.value;
  else productTypes.push(res.value);
  return { data: { ...data, productTypes }, keys, configurations };
}

/** Issues of the model with `unitKey` changed to `candidate` (`null` removes a product type) that concern that unit. */
export function validateUnitChange(model: StandardRuleSet, unitKey: string, candidate: unknown, opts: ValidateOptions = {}): RuleIssue[] {
  const changed = unitKey.startsWith(SHARED)
    ? changeSharedUnit(model.data, unitKey, candidate)
    : unitKey.startsWith(PRODUCT_TYPES)
      ? changeProductType(model.data, unitKey, candidate)
      : refused(unitKey, `only ${PRODUCT_TYPES}<slug> and ${SHARED}<name> units can be changed`);
  if ('issues' in changed) return changed.issues.map((issue) => withSeverity(issue, opts.sourceOfTruth));
  const { keys, configurations } = changed;
  const concerns = (issue: RuleIssue) =>
    keys.has(issue.unit) ||
    issue.unit.startsWith(COMPILED) ||
    (issue.unit === WHOLE_RULES_UNIT && configurations.has(issue.path)) ||
    (issue.related ?? []).some((r) => keys.has(r));
  return validateRuleSet({ catalog: model.catalog, data: changed.data }, opts).filter(concerns);
}
