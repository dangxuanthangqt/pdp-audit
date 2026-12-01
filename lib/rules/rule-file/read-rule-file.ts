// Rules interchange file → units (format: rule-file-format.ts). Reads only: it never writes the database (an import
// merges the units into the current model, validates the whole of it, then writes one change set; a later plan). Checks,
// each problem a RuleIssue with the unit it is about: the format name; `format_version` (newer → RULE_FILE_FORMAT_TOO_NEW
// and nothing else is read); `scope`; every unit entry (a unit listed twice, a `kind` that is not the unit's, a product
// type whose unit is not the slug of its configuration); every payload upgraded from its `schema_version` and parsed
// with the current unit schema; a `full` file must hold the 8 shared units.

import { z } from 'zod';
import { DEFAULT_RULE_SCHEMA, type RuleSchemaContext } from '../history/rule-rows-mapping';
import { productTypeUnitKey, sharedUnitKey, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import { RULE_UNIT_KINDS, type RuleUnitKind } from '../schema-upgrades/rule-schema-versions';
import { upgradePayload } from '../schema-upgrades/upgrade-rule-payload';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import type { ProductType } from '../standard/schemas-product-type';
import { SHARED_UNIT_NAMES, type SharedParams, type SharedUnitName } from '../standard/schemas-shared';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { RULE_FILE_FORMAT, RULE_FILE_FORMAT_TOO_NEW, RULE_FILE_FORMAT_VERSION, RULE_FILE_INVALID, RULE_FILE_SCOPES, type RuleFileScope } from './rule-file-format';

export interface ReadRuleFileUnit {
  unit: string;
  kind: RuleUnitKind;
  /** The version the value is at now (upgraded: the current one). */
  schemaVersion: number;
  value: ProductType | SharedParams[SharedUnitName];
}

export interface ReadRuleFileResult {
  scope: RuleFileScope | null;
  rulesVersion: number | null;
  /** The units that read cleanly, in file order. */
  units: ReadRuleFileUnit[];
  /** The whole model: a `full` file without any issue (product types in slug order); null otherwise. */
  data: StandardRuleData | null;
  issues: RuleIssue[];
}

const Header = z.strictObject({
  format: z.literal(RULE_FILE_FORMAT),
  format_version: z.literal(RULE_FILE_FORMAT_VERSION),
  scope: z.enum(RULE_FILE_SCOPES),
  exported_at: z.string().min(1),
  rules_version: z.number().int().nonnegative(),
  units: z.array(z.unknown()),
});
const Entry = z.strictObject({ unit: z.string().min(1), kind: z.enum(RULE_UNIT_KINDS), schema_version: z.number(), value: z.unknown() });

const invalid = (unit: string, path: string, message: string): RuleIssue => ({ severity: 'error', code: RULE_FILE_INVALID, unit, path, message });
const zodText = (e: z.ZodError) => e.issues.map((i) => `${i.path.join('.') || '(top)'}: ${i.message}`).join('; ');

function readEntry(raw: unknown, i: number, schema: RuleSchemaContext, issues: RuleIssue[]): ReadRuleFileUnit | null {
  const reject = (...found: RuleIssue[]): null => {
    issues.push(...found);
    return null;
  };
  const e = Entry.safeParse(raw);
  if (!e.success) return reject(invalid(WHOLE_RULES_UNIT, `units[${i}]`, zodText(e.error)));
  const { unit, kind, schema_version: version, value } = e.data;
  const expected = kind === 'product-type' ? productTypeUnitKey('') : sharedUnitKey(kind);
  if (kind === 'product-type' ? !unit.startsWith(expected) : unit !== expected) {
    return reject(invalid(unit, '', `kind ${kind} does not match the unit (expected ${kind === 'product-type' ? `${expected}<slug>` : expected})`));
  }
  const up = upgradePayload(kind, version, value, schema.steps, { currentVersion: schema.versions[kind], unit });
  if ('issues' in up) return reject(...up.issues);
  if (kind === 'product-type') {
    const own = productTypeUnitKey(productTypeSlug((up.payload as ProductType).configuration));
    if (own !== unit) return reject(invalid(unit, 'configuration', `the configuration of this unit is the unit ${own}`));
  }
  return { unit, kind, schemaVersion: up.version, value: up.payload };
}

export function readRuleFile(text: string, schema: RuleSchemaContext = DEFAULT_RULE_SCHEMA): ReadRuleFileResult {
  const fail = (issue: RuleIssue): ReadRuleFileResult => ({ scope: null, rulesVersion: null, units: [], data: null, issues: [issue] });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (err) {
    return fail(invalid(WHOLE_RULES_UNIT, '', `not JSON (${err instanceof Error ? err.message : String(err)})`));
  }
  const top = (json ?? {}) as Record<string, unknown>;
  if (top.format !== RULE_FILE_FORMAT) return fail(invalid(WHOLE_RULES_UNIT, 'format', `not a rules file (format must be "${RULE_FILE_FORMAT}")`));
  if (typeof top.format_version === 'number' && top.format_version > RULE_FILE_FORMAT_VERSION) {
    const why = `format_version ${top.format_version} is newer than this app reads (${RULE_FILE_FORMAT_VERSION}); update the app`;
    return fail({ severity: 'error', code: RULE_FILE_FORMAT_TOO_NEW, unit: WHOLE_RULES_UNIT, path: 'format_version', message: why });
  }
  const header = Header.safeParse(json);
  if (!header.success) return fail(invalid(WHOLE_RULES_UNIT, '', zodText(header.error)));
  const { scope, rules_version: rulesVersion } = header.data;
  const issues: RuleIssue[] = [];
  const units: ReadRuleFileUnit[] = [];
  const seen = new Set<string>();
  header.data.units.forEach((raw, i) => {
    const u = readEntry(raw, i, schema, issues);
    if (!u) return;
    if (seen.has(u.unit)) issues.push(invalid(u.unit, '', 'listed twice in the file'));
    else {
      seen.add(u.unit);
      units.push(u);
    }
  });
  if (scope === 'full') {
    for (const name of SHARED_UNIT_NAMES) if (!seen.has(sharedUnitKey(name))) issues.push(invalid(sharedUnitKey(name), '', 'a full rules file must hold every shared unit'));
  }
  return { scope, rulesVersion, units, data: scope === 'full' && issues.length === 0 ? modelOf(units) : null, issues };
}

function modelOf(units: readonly ReadRuleFileUnit[]): StandardRuleData {
  const productTypes = units
    .filter((u) => u.kind === 'product-type')
    .map((u) => u.value as ProductType)
    .sort((a, b) => compareSlugs(productTypeSlug(a.configuration), productTypeSlug(b.configuration)));
  const shared = Object.fromEntries(SHARED_UNIT_NAMES.map((n) => [n, units.find((u) => u.kind === n)!.value])) as SharedParams;
  return { productTypes, shared };
}
