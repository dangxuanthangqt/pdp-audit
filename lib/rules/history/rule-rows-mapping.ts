// Rule unit ↔ database row. A product type is one `rule_product_types` row (top-level fields in columns, nested parts
// as JSON text); a shared unit is one `rule_shared` row (its value as JSON, its own decision apart). Reading never
// trusts a row: every JSON column is parsed in its own try/catch, and a broken one is reported with the unit and the
// field it holds. Rows are decoded AS STORED (not upgraded, not schema-checked): the caller upgrades and parses.

import { eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleProductTypes, ruleShared, type RuleProductTypeRow, type RuleSharedRow } from '@/lib/db/schema/rules';
import { productTypeUnitKey, RULE_STORED_JSON_INVALID, sharedUnitKey, UNIT_SCHEMA_INVALID, type RuleIssue } from '../rule-issue';
import { CURRENT_SCHEMA_VERSION, type RuleUnitKind } from '../schema-upgrades/rule-schema-versions';
import { RULE_UPGRADE_STEPS, type RuleUpgradeStep } from '../schema-upgrades/rule-upgrade-steps';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import type { ProductType } from '../standard/schemas-product-type';
import { isSharedUnitName, SHARED_UNIT_NAMES, type SharedUnitName } from '../standard/schemas-shared';

/** The upgrade steps and the version each kind is read and written at (tests pass their own). */
export interface RuleSchemaContext {
  readonly steps: readonly RuleUpgradeStep[];
  readonly versions: Readonly<Record<RuleUnitKind, number>>;
}

export const DEFAULT_RULE_SCHEMA: RuleSchemaContext = { steps: RULE_UPGRADE_STEPS, versions: CURRENT_SCHEMA_VERSION };

export interface StoredUnit {
  /** `product-types/<slug>` (the slug column) or `shared/<name>`. */
  readonly unit: string;
  /** null: a `rule_shared` row whose name is not a known shared unit. */
  readonly kind: RuleUnitKind | null;
  readonly schemaVersion: number;
  /** Where the unit is stored, for display next to an issue. */
  readonly origin: string;
  /** The payload as stored (undefined when `issues` is not empty). */
  readonly payload: unknown;
  readonly issues: readonly RuleIssue[];
}

type Db = Pick<DbHandle, 'db'>;
type Obj = Record<string, unknown>;

/** ProductType field → its JSON column; configuration, group and audited have plain columns (a test checks the schema). */
export const PRODUCT_TYPE_JSON_COLUMNS = [
  ['price', 'priceJson'],
  ['name', 'nameJson'],
  ['description', 'descriptionJson'],
  ['notes', 'notesJson'],
  ['decision', 'decisionJson'],
] as const satisfies readonly (readonly [keyof ProductType, keyof RuleProductTypeRow])[];

const issue = (code: string, unit: string, path: string, message: string): RuleIssue => ({ severity: 'error', code, unit, path, message });

/** JSON text of one column → value; a parse error is reported at `path` and gives undefined. */
function parseColumn(text: string | null, unit: string, path: string, column: string, issues: RuleIssue[]): unknown {
  if (text === null) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch (err) {
    issues.push(issue(RULE_STORED_JSON_INVALID, unit, path, `${column} is not valid JSON (${err instanceof Error ? err.message : String(err)})`));
    return undefined;
  }
}

export function decodeProductTypeRow(row: RuleProductTypeRow): StoredUnit {
  const unit = productTypeUnitKey(row.slug);
  const issues: RuleIssue[] = [];
  const expected = productTypeSlug(row.configuration);
  if (row.slug !== expected) {
    issues.push(issue(UNIT_SCHEMA_INVALID, unit, 'configuration', `the stored slug "${row.slug}" does not match the configuration (expected "${expected}")`));
  }
  // 0/1 only: any other stored value goes to the schema as is and is reported there, never coerced.
  const payload: Obj = { configuration: row.configuration, group: row.grp, audited: row.audited === 1 ? true : row.audited === 0 ? false : row.audited };
  for (const [key, column] of PRODUCT_TYPE_JSON_COLUMNS) {
    const value = parseColumn(row[column], unit, key, `rule_product_types.${column.replace(/Json$/, '_json')}`, issues);
    if (value !== undefined) payload[key] = value;
  }
  const origin = `rule_product_types ${JSON.stringify(row.configuration)}`;
  return { unit, kind: 'product-type', schemaVersion: row.schemaVersion, origin, payload: issues.length ? undefined : payload, issues };
}

export function decodeSharedRow(row: RuleSharedRow): StoredUnit {
  const unit = sharedUnitKey(row.name);
  const origin = `rule_shared ${JSON.stringify(row.name)}`;
  const kind = isSharedUnitName(row.name) ? row.name : null;
  const issues: RuleIssue[] = [];
  if (!kind) issues.push(issue(UNIT_SCHEMA_INVALID, unit, '', `unknown shared unit; expected one of ${SHARED_UNIT_NAMES.join(', ')}`));
  const value = parseColumn(row.valueJson, unit, '', 'rule_shared.value_json', issues);
  const decision = parseColumn(row.decisionJson, unit, 'decision', 'rule_shared.decision_json', issues);
  const isObj = value !== null && typeof value === 'object' && !Array.isArray(value);
  if (value !== undefined && !isObj) issues.push(issue(UNIT_SCHEMA_INVALID, unit, '', 'rule_shared.value_json must hold a JSON object'));
  if (isObj && Object.hasOwn(value, 'decision')) {
    issues.push(issue(UNIT_SCHEMA_INVALID, unit, 'decision', 'the unit decision is stored in decision_json, not in value_json'));
  }
  const payload = issues.length ? undefined : { ...(value as Obj), ...(decision === undefined ? {} : { decision }) };
  return { unit, kind, schemaVersion: row.schemaVersion, origin, payload, issues };
}

/** Every stored unit: product types in slug order (code units), then the shared units in their fixed order. */
export function readStoredUnits(h: Db): StoredUnit[] {
  const types = h.db.select().from(ruleProductTypes).all().sort((a, b) => compareSlugs(a.slug, b.slug));
  const rank = (name: string) => (isSharedUnitName(name) ? SHARED_UNIT_NAMES.indexOf(name) : SHARED_UNIT_NAMES.length);
  const shared = h.db.select().from(ruleShared).all().sort((a, b) => rank(a.name) - rank(b.name) || compareSlugs(a.name, b.name));
  return [...types.map(decodeProductTypeRow), ...shared.map(decodeSharedRow)];
}

const json = (v: unknown): string | null => (v === undefined ? null : JSON.stringify(v));

export function productTypeToRow(pt: ProductType, schemaVersion: number, at: string): RuleProductTypeRow {
  return {
    configuration: pt.configuration,
    slug: productTypeSlug(pt.configuration),
    grp: pt.group,
    audited: pt.audited ? 1 : 0,
    priceJson: json(pt.price),
    nameJson: json(pt.name),
    descriptionJson: json(pt.description),
    notesJson: json(pt.notes),
    decisionJson: json(pt.decision),
    schemaVersion,
    updatedAt: at,
  };
}

export function sharedUnitToRow(name: SharedUnitName, value: object, schemaVersion: number, at: string): RuleSharedRow {
  const { decision, ...rest } = value as Obj;
  return { name, valueJson: JSON.stringify(rest), decisionJson: json(decision), schemaVersion, updatedAt: at };
}

/** Next state of the changed units: rows to remove (by unit key) first, then rows to insert. */
export interface UnitRowWrites {
  remove: string[];
  productTypes: RuleProductTypeRow[];
  shared: RuleSharedRow[];
}

const PT_PREFIX = productTypeUnitKey('');
const SHARED_PREFIX = sharedUnitKey('');

export function writeUnitRows(h: Db, w: UnitRowWrites): void {
  for (const unit of w.remove) {
    if (unit.startsWith(PT_PREFIX)) h.db.delete(ruleProductTypes).where(eq(ruleProductTypes.slug, unit.slice(PT_PREFIX.length))).run();
    else if (unit.startsWith(SHARED_PREFIX)) h.db.delete(ruleShared).where(eq(ruleShared.name, unit.slice(SHARED_PREFIX.length))).run();
    else throw new Error(`not a rule unit key: ${unit}`);
  }
  if (w.productTypes.length) h.db.insert(ruleProductTypes).values(w.productTypes).run();
  if (w.shared.length) h.db.insert(ruleShared).values(w.shared).run();
}
