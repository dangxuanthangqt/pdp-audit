// Standard model → the rules interchange file (format: rule-file-format.ts). Deterministic: the bytes depend only on
// the model and the header values passed in (no clock, no database read here). Each unit is parsed again with its
// schema first, so the file always holds valid units in schema key order whatever object the caller built.

import { formatIssue, productTypeUnitKey, sharedUnitKey, type RuleIssue } from '../rule-issue';
import { CURRENT_SCHEMA_VERSION } from '../schema-upgrades/rule-schema-versions';
import { parseProductType, parseSharedUnit } from '../standard/parse-standard-units';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import { SHARED_UNIT_NAMES } from '../standard/schemas-shared';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { RULE_FILE_FORMAT, RULE_FILE_FORMAT_VERSION, type RuleFileHeaderValues, type RuleFileUnitEntry } from './rule-file-format';

function valueOf(res: { value: unknown } | { issues: RuleIssue[] }): unknown {
  if ('issues' in res) throw new TypeError(`writeRuleFile: the model is not valid:\n${res.issues.map(formatIssue).join('\n')}`);
  return res.value;
}

export function writeRuleFile(model: StandardRuleData, header: RuleFileHeaderValues): string {
  const types = model.productTypes
    .map((p) => ({ p, slug: productTypeSlug(p.configuration) }))
    .sort((a, b) => compareSlugs(a.slug, b.slug));
  const units: RuleFileUnitEntry[] = [
    ...types.map(({ p, slug }): RuleFileUnitEntry => {
      const unit = productTypeUnitKey(slug);
      return { unit, kind: 'product-type', schema_version: CURRENT_SCHEMA_VERSION['product-type'], value: valueOf(parseProductType(p, unit)) };
    }),
    ...SHARED_UNIT_NAMES.map((name): RuleFileUnitEntry => ({
      unit: sharedUnitKey(name),
      kind: name,
      schema_version: CURRENT_SCHEMA_VERSION[name],
      value: valueOf(parseSharedUnit(name, model.shared[name])),
    })),
  ];
  const file = {
    format: RULE_FILE_FORMAT,
    format_version: RULE_FILE_FORMAT_VERSION,
    scope: header.scope,
    exported_at: header.exportedAt,
    rules_version: header.rulesVersion,
    units,
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}
