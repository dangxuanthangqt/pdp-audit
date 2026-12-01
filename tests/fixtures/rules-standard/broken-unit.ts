// Rule sources with ONE broken unit, for the tests of what the app does with them (phase 06): today's real rules (the
// importer on the Python copies of this checkout), one unit changed, and every unit parsed on its own with the current
// unit schema exactly like the database source does (database-rule-source.ts): the broken unit is reported with its
// unit and field, it is left out, the other units stay readable and `data` is null.
//
//   brokenProfileSource()     product-types/lovepop-card: `price.prices.non_license` is text
//   brokenThresholdsSource()  shared/thresholds: `old_sku_max` is text
//   withSharedSource(name, v) a valid model with one shared unit replaced (no unit left out)

import { importRulesFromPythonCopies } from '@/lib/rules/import/import-rules-from-python-copies';
import { deepFreeze } from '@/lib/rules/deep-freeze';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import type { RuleSource } from '@/lib/rules/sources/rule-source';
import { parseProductType, parseSharedUnit } from '@/lib/rules/standard/parse-standard-units';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { SHARED_UNIT_NAMES, type SharedParams, type SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';

type RawModel = { productTypes: Record<string, unknown>[]; shared: Record<string, unknown> };

let imported: StandardRuleData | undefined;
/** Today's real rules, a fresh copy per call (bubble lists included). */
export function importedModel(): StandardRuleData {
  if (!imported) {
    const res = importRulesFromPythonCopies(process.cwd());
    if (!res.data) throw new Error(res.issues.map(formatIssue).join('\n'));
    imported = res.data;
  }
  return structuredClone(imported);
}

let count = 0;

/** The real rules with `change` applied to the raw model, read unit by unit like the database source. */
export function brokenSource(change: (raw: RawModel) => void, version = '1'): RuleSource {
  const raw = importedModel() as unknown as RawModel;
  change(raw);
  const issues: RuleIssue[] = [];
  const productTypes: ProductType[] = [];
  const shared: Partial<Record<SharedUnitName, unknown>> = {};
  for (const p of raw.productTypes) {
    const res = parseProductType(p);
    if ('issues' in res) issues.push(...res.issues);
    else productTypes.push(res.value);
  }
  for (const name of SHARED_UNIT_NAMES) {
    const res = parseSharedUnit(name, raw.shared[name]);
    if ('issues' in res) issues.push(...res.issues);
    else shared[name] = res.value;
  }
  const units = { productTypes, shared: shared as Partial<SharedParams> };
  const data = issues.length ? null : { productTypes, shared: shared as SharedParams };
  const snapshot = deepFreeze({ data, units, version, issues, origins: {} });
  const id = `model:broken-unit-${++count}`;
  return { kind: 'model', id, signature: () => version, load: () => snapshot };
}

export const brokenProfileSource = (): RuleSource =>
  brokenSource((raw) => {
    const card = raw.productTypes.find((p) => p.configuration === 'Lovepop Card')! as { price: { prices: Record<string, unknown> } };
    card.price.prices.non_license = 'thirteen';
  });

export const brokenThresholdsSource = (): RuleSource =>
  brokenSource((raw) => {
    (raw.shared.thresholds as Record<string, unknown>).old_sku_max = 'five thousand';
  });

/** A valid model (every unit parses) with one shared unit replaced. */
export function withSharedSource<N extends SharedUnitName>(name: N, value: SharedParams[N]): RuleSource {
  const model = importedModel();
  return createModelRuleSource({ ...model, shared: { ...model.shared, [name]: value } });
}
