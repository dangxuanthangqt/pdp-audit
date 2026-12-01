// The clean validation model (tests/fixtures/rules-standard/validation-base) with the real catalog of the repo, and
// how the validation tests read issues: one line per issue, `<severity> <code> <unit> › <path>: <message>` plus the
// related units. Fresh objects on every call, so a test may change its copy.

import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import type { CatalogRule } from '@/lib/rules/catalog/catalog-schema';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import type { RulesSourceOfTruth } from '@/lib/rules/standard/issue-severity';
import { parseStandardRuleData } from '@/lib/rules/standard/parse-standard-units';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { validateRuleSet, type StandardRuleSet } from '@/lib/rules/standard/validate-standard-rules';

const DIR = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'rules-standard', 'validation-base');
const readYaml = (file: string): unknown => parse(fs.readFileSync(path.join(DIR, file), 'utf8'), { version: '1.2', schema: 'core' });

let catalog: CatalogRule[] | undefined;
/** The repo catalog (read once per test file), a fresh copy per call. */
export function realCatalog(): CatalogRule[] {
  if (!catalog) {
    const res = readCatalogYaml();
    if (res.issues.length) throw new Error(res.issues.map(formatIssue).join('\n'));
    catalog = res.rules;
  }
  return structuredClone(catalog);
}

export function baseData(): StandardRuleData {
  const res = parseStandardRuleData({ productTypes: readYaml('product-types.yaml'), shared: readYaml('shared.yaml') });
  if ('issues' in res) throw new Error(res.issues.map(formatIssue).join('\n'));
  return res.value;
}

/** A model a test may change (the checks take it as a read-only StandardRuleSet). */
export interface EditableModel extends StandardRuleSet {
  catalog: CatalogRule[];
  data: StandardRuleData;
}

export const baseModel = (): EditableModel => ({ catalog: realCatalog(), data: baseData() });

/** The product type of `configuration` (the test fails when there is none). */
export function pt(data: StandardRuleData, configuration: string): ProductType {
  const p = data.productTypes.find((x) => x.configuration === configuration);
  if (!p) throw new Error(`no product type ${configuration}`);
  return p;
}

export const issueLine = (i: RuleIssue): string =>
  `${i.severity} ${i.code} ${formatIssue(i)}${i.related?.length ? ` [related: ${i.related.join(', ')}]` : ''}`;

/** Issue lines that are not info (info is only counted). */
export const shownLines = (issues: readonly RuleIssue[]): string[] => issues.filter((i) => i.severity !== 'info').map(issueLine);

/** Validate the base model after `edit`; returns the shown issue lines (severities of `source`, stated, not defaulted). */
export function validateEdited(edit: (m: EditableModel) => void, source: RulesSourceOfTruth = 'python-copies'): string[] {
  const m = baseModel();
  edit(m);
  return shownLines(validateRuleSet(m, { sourceOfTruth: source }));
}
