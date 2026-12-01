// Parse one editable unit (a product type, a shared unit) without touching any file or database: the database source
// (phase 03), the rule-file reader (phase 04) and a future edit form all call these. A failure lists every problem as a
// `RuleIssue` whose `unit` is the unit key and whose `path` is the field inside the unit.

import type { RuleUnitKind } from '../schema-upgrades/rule-schema-versions';
import {
  productTypeUnitKey,
  ruleIssuesFromZod,
  sharedUnitKey,
  UNIT_SCHEMA_INVALID,
  type RuleIssue,
} from '../rule-issue';
import { productTypeSlug } from './product-type-slug';
import { ProductType } from './schemas-product-type';
import {
  isSharedUnitName,
  SHARED_UNIT_NAMES,
  SHARED_UNIT_SCHEMAS,
  type SharedParams,
  type SharedUnitName,
} from './schemas-shared';
import type { StandardRuleData } from './standard-rule-data';

export type UnitParseResult<T> = { value: T } | { issues: RuleIssue[] };

const issue = (unit: string, path: string, message: string): RuleIssue => ({ severity: 'error', code: UNIT_SCHEMA_INVALID, unit, path, message });
const unknownSharedUnit = (name: string) => issue(sharedUnitKey(name), '', `unknown shared unit; expected one of ${SHARED_UNIT_NAMES.join(', ')}`);

/** `product-types/<slug>` from the raw value's configuration; `product-types/?` when there is none to read. */
export function productTypeUnitOf(raw: unknown): string {
  const cfg = raw !== null && typeof raw === 'object' ? (raw as { configuration?: unknown }).configuration : undefined;
  return productTypeUnitKey((typeof cfg === 'string' && productTypeSlug(cfg)) || '?');
}

/** `unit`: the key the caller already knows (database row, file entry); derived from `configuration` otherwise. */
export function parseProductType(raw: unknown, unit: string = productTypeUnitOf(raw)): UnitParseResult<ProductType> {
  const res = ProductType.safeParse(raw);
  return res.success ? { value: res.data } : { issues: ruleIssuesFromZod(res.error, { unit, value: raw }) };
}

export function parseSharedUnit<N extends SharedUnitName>(name: N, raw: unknown): UnitParseResult<SharedParams[N]>;
export function parseSharedUnit(name: string, raw: unknown): UnitParseResult<unknown>;
export function parseSharedUnit(name: string, raw: unknown): UnitParseResult<unknown> {
  if (!isSharedUnitName(name)) return { issues: [unknownSharedUnit(name)] };
  const res = SHARED_UNIT_SCHEMAS[name].safeParse(raw);
  return res.success ? { value: res.data } : { issues: ruleIssuesFromZod(res.error, { unit: sharedUnitKey(name), value: raw }) };
}

/** Parsed value of a unit kind. */
export type RuleUnitValue<K extends RuleUnitKind> = K extends SharedUnitName ? SharedParams[K] : ProductType;

/** Parse a payload of the given kind with the CURRENT schema (`unit` only names a product type's issues). */
export function parseUnitPayload<K extends RuleUnitKind>(kind: K, payload: unknown, unit?: string): UnitParseResult<RuleUnitValue<K>> {
  const res = kind === 'product-type' ? parseProductType(payload, unit) : parseSharedUnit(kind, payload);
  // Each branch parses with the schema of `kind`, so the value has that kind's type (TS cannot narrow a generic K).
  return res as UnitParseResult<RuleUnitValue<K>>;
}

/** Parse a whole model (every product type, the 8 shared units), collecting the issues of every unit. */
export function parseStandardRuleData(raw: { productTypes: unknown; shared: unknown }): UnitParseResult<StandardRuleData> {
  const issues: RuleIssue[] = [];
  const productTypes: ProductType[] = [];
  if (Array.isArray(raw.productTypes)) {
    for (const p of raw.productTypes) {
      const res = parseProductType(p);
      if ('issues' in res) issues.push(...res.issues);
      else productTypes.push(res.value);
    }
  } else {
    issues.push(issue('product-types', '', 'expected a list of product types'));
  }
  const shared: Partial<Record<SharedUnitName, unknown>> = {};
  const rawShared = raw.shared;
  if (rawShared === null || typeof rawShared !== 'object' || Array.isArray(rawShared)) {
    issues.push(issue('shared', '', 'expected an object of shared units'));
  } else {
    const given = rawShared as Record<string, unknown>;
    for (const name of Object.keys(given)) if (!isSharedUnitName(name)) issues.push(unknownSharedUnit(name));
    for (const name of SHARED_UNIT_NAMES) {
      if (!(name in given)) {
        issues.push(issue(sharedUnitKey(name), '', 'missing shared unit'));
        continue;
      }
      const res = parseSharedUnit(name, given[name]);
      if ('issues' in res) issues.push(...res.issues);
      else shared[name] = res.value;
    }
  }
  return issues.length ? { issues } : { value: { productTypes, shared: shared as SharedParams } };
}
