// The rule source of the running app: the rule tables of the app database (phase 03 tables, wired in by phase 06).
// `load()` reads the version and both rule tables in ONE read transaction (one consistent snapshot, even while the
// worker writes). Each row is decoded on its own (rule-rows-mapping.ts), its schema version checked, an older payload
// upgraded IN MEMORY with the upgrade steps (the web and rules:export never see an old shape even before
// upgradeStoredRules rewrote the rows), then parsed with the current unit schema. Every problem is a blocking issue
// with the unit and the field; the units that did parse stay available in `units`. Shared units without any product
// type is a warning (RULES_NO_PRODUCT_TYPES), not silently complete: every product would be checked without its rules.

import type { DbHandle } from '@/lib/db/client';
import { deepFreeze } from '../deep-freeze';
import { RULES_EMPTY, RULES_NO_PRODUCT_TYPES, sharedUnitKey, UNIT_SCHEMA_INVALID, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import { upgradePayload } from '../schema-upgrades/upgrade-rule-payload';
import type { ProductType } from '../standard/schemas-product-type';
import { SHARED_UNIT_NAMES, type SharedParams, type SharedUnitName } from '../standard/schemas-shared';
import { DEFAULT_RULE_SCHEMA, readStoredUnits, type RuleSchemaContext } from '../history/rule-rows-mapping';
import { readAppChangesSince } from '../history/decisions-changed-since-cutover';
import { readRulesVersionText } from '../history/write-rule-change-set';
import type { RuleSource, RuleSourceSnapshot } from './rule-source';

const EMPTY_MESSAGE =
  'there are no rules in the database. Ask the developer, or restore the latest backup (developer: an empty database is filled from rules/rules-seed.json at the next start)';

function readSnapshot(h: Pick<DbHandle, 'db'>, schema: RuleSchemaContext): RuleSourceSnapshot {
  const version = readRulesVersionText(h);
  const stored = readStoredUnits(h);
  if (stored.length === 0) {
    const empty: RuleIssue = { severity: 'error', code: RULES_EMPTY, unit: WHOLE_RULES_UNIT, path: '', message: EMPTY_MESSAGE };
    return { data: null, units: { productTypes: [], shared: {} }, version, issues: [empty], origins: {} };
  }
  const issues: RuleIssue[] = [];
  const origins: Record<string, string> = {};
  const productTypes: ProductType[] = [];
  const shared: Partial<Record<SharedUnitName, unknown>> = {};
  for (const s of stored) {
    origins[s.unit] = s.origin;
    if (s.issues.length || s.kind === null) {
      issues.push(...s.issues);
      continue;
    }
    const up = upgradePayload(s.kind, s.schemaVersion, s.payload, schema.steps, { currentVersion: schema.versions[s.kind], unit: s.unit });
    if ('issues' in up) issues.push(...up.issues);
    else if (s.kind === 'product-type') productTypes.push(up.payload as ProductType);
    else shared[s.kind] = up.payload;
  }
  for (const name of SHARED_UNIT_NAMES) {
    const unit = sharedUnitKey(name);
    if (!(unit in origins)) issues.push({ severity: 'error', code: UNIT_SCHEMA_INVALID, unit, path: '', message: 'missing shared unit' });
  }
  if (!stored.some((s) => s.kind === 'product-type')) {
    const message = 'no product type in the database: every product will be checked without its product type rules';
    issues.push({ severity: 'warning', code: RULES_NO_PRODUCT_TYPES, unit: WHOLE_RULES_UNIT, path: '', message });
  }
  const complete = !issues.some((i) => i.severity === 'error');
  const sharedParams = shared as Partial<SharedParams>;
  return {
    data: complete ? { productTypes, shared: sharedParams as SharedParams } : null,
    units: { productTypes, shared: sharedParams },
    version,
    issues,
    origins,
    appChangesSinceCutover: readAppChangesSince(h),
  };
}

/** Every `:memory:` connection is a database of its own: it gets its own id, so two never share a cache key. */
const memoryIds = new WeakMap<DbHandle['sqlite'], number>();
let memoryCount = 0;
function sourceId(handle: Pick<DbHandle, 'sqlite' | 'file'>): string {
  if (handle.file !== ':memory:') return `database:${handle.file}`;
  let n = memoryIds.get(handle.sqlite);
  if (n === undefined) memoryIds.set(handle.sqlite, (n = ++memoryCount));
  return `database::memory:#${n}`;
}

export function createDatabaseRuleSource(handle: Pick<DbHandle, 'db' | 'sqlite' | 'file'>, schema: RuleSchemaContext = DEFAULT_RULE_SCHEMA): RuleSource {
  return {
    kind: 'database',
    id: sourceId(handle),
    signature: () => readRulesVersionText(handle),
    // Deferred: the snapshot starts at the first SELECT (the version) and covers both tables (WAL readers never block).
    load: () => deepFreeze(handle.sqlite.transaction(() => readSnapshot(handle, schema)).deferred()),
  };
}
