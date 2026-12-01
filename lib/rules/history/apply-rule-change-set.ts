// Write the standard model into the rule tables as ONE change set: compare it unit by unit with what is stored, write
// only the units that changed, record every changed leaf (rule-value-diff.ts) and bump `rules_version`, all in one
// BEGIN IMMEDIATE transaction (the comparison is made inside it, so two writers cannot both diff against the same
// state). Nothing changed → nothing written, `changeSetId: null`.
//
// Refused (RuleChangeSetRefused, nothing written):
//   a source other than python-sync / seed / upgrade without `expectedVersion` (TypeError: it must say what it read);
//   the next data fails the unit schemas or repeats a configuration/slug (the database only ever holds valid units);
//   `expectedVersion` differs from `rules_version` (RULES_VERSION_CONFLICT: someone else changed the rules);
//   a stored row cannot be read (bad JSON, unknown shared unit): no diff against a guess;
//   a stored row is of an older schema version (RULES_NEED_UPGRADE: upgradeStoredRules first, otherwise a renamed
//   field would be recorded as a removal + addition by a person) or a newer one (RULE_SCHEMA_TOO_NEW).

import { z } from 'zod';
import type { DbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import {
  DUPLICATE_CONFIGURATION,
  formatIssue,
  productTypeUnitKey,
  RULE_SCHEMA_TOO_NEW,
  RULES_NEED_UPGRADE,
  RULES_VERSION_CONFLICT,
  sharedUnitKey,
  WHOLE_RULES_UNIT,
  type RuleIssue,
} from '../rule-issue';
import { parseStandardRuleData } from '../standard/parse-standard-units';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import type { ProductType } from '../standard/schemas-product-type';
import { SHARED_UNIT_NAMES } from '../standard/schemas-shared';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { DEFAULT_RULE_SCHEMA, productTypeToRow, readStoredUnits, sharedUnitToRow, writeUnitRows, type RuleSchemaContext, type StoredUnit } from './rule-rows-mapping';
import {
  insertRuleChangeSet,
  isRebuildableRuleSource,
  readRulesVersion,
  REBUILDABLE_RULE_SOURCES,
  RuleChangeSource,
  unitChanges,
  type StoredRuleChange,
} from './write-rule-change-set';

export class RuleChangeSetRefused extends Error {
  /** Code of the first issue (RULES_VERSION_CONFLICT, RULES_NEED_UPGRADE, …). */
  readonly code: string;
  constructor(readonly issues: readonly RuleIssue[]) {
    super(`The rule change set was refused:\n${issues.map(formatIssue).join('\n')}`);
    this.name = 'RuleChangeSetRefused';
    this.code = issues[0]?.code ?? 'REFUSED';
  }
}

const Options = z.strictObject({
  actor: z.string().trim().min(1, 'actor is required'),
  /** `upgrade` change sets are written only by upgradeStoredRules. */
  source: RuleChangeSource.exclude(['upgrade']),
  reason: z.string().nullish(),
  sourceRef: z.string().nullish(),
  /** `rules_version` the caller read before editing: a different current version is refused. */
  expectedVersion: z.number().int().nonnegative().optional(),
  /** Timestamp of the change set and the rewritten rows (default nowIso()). */
  at: z.string().min(1).optional(),
});

export type ApplyRuleChangeSetOptions = z.input<typeof Options>;

export interface RuleChangeSetResult {
  changeSetId: number | null;
  changes: StoredRuleChange[];
  rulesVersion: number;
}

const error = (code: string, unit: string, path: string, message: string): RuleIssue => ({ severity: 'error', code, unit, path, message });

interface NextUnit {
  kind: 'product-type' | (typeof SHARED_UNIT_NAMES)[number];
  payload: object;
}

/** The next model, each unit parsed with the current schema; refused with every issue. */
function nextUnits(next: StandardRuleData): Map<string, NextUnit> {
  const issues: RuleIssue[] = [];
  const slugs = new Map<string, string>();
  for (const p of Array.isArray(next.productTypes) ? next.productTypes : []) {
    const cfg = (p as { configuration?: unknown })?.configuration;
    const slug = typeof cfg === 'string' ? productTypeSlug(cfg) : '';
    if (!slug) continue; // the schema reports it
    const other = slugs.get(slug);
    if (other !== undefined) {
      const why = other === cfg ? `${JSON.stringify(cfg)} is defined twice` : `slug "${slug}" is used by ${JSON.stringify(other)} and ${JSON.stringify(cfg)}`;
      issues.push(error(DUPLICATE_CONFIGURATION, productTypeUnitKey(slug), 'configuration', why));
    } else slugs.set(slug, cfg as string);
  }
  const parsed = parseStandardRuleData({ productTypes: next.productTypes, shared: next.shared });
  if ('issues' in parsed) issues.unshift(...parsed.issues);
  if (issues.length || 'issues' in parsed) throw new RuleChangeSetRefused(issues);
  const units = new Map<string, NextUnit>();
  for (const p of parsed.value.productTypes) units.set(productTypeUnitKey(productTypeSlug(p.configuration)), { kind: 'product-type', payload: p });
  for (const name of SHARED_UNIT_NAMES) units.set(sharedUnitKey(name), { kind: name, payload: parsed.value.shared[name] });
  return units;
}

/** Stored units by key; refused when one cannot be read or is not at the current schema version. */
function storedUnits(h: Pick<DbHandle, 'db'>, schema: RuleSchemaContext): Map<string, StoredUnit> {
  const issues: RuleIssue[] = [];
  const units = new Map<string, StoredUnit>();
  for (const s of readStoredUnits(h)) {
    units.set(s.unit, s);
    if (s.issues.length || s.kind === null) {
      issues.push(...s.issues);
      continue;
    }
    const current = schema.versions[s.kind];
    const at = `stored with schema version ${s.schemaVersion}`;
    if (s.schemaVersion < current) issues.push(error(RULES_NEED_UPGRADE, s.unit, '', `${at}, current is ${current}: run upgradeStoredRules first`));
    else if (s.schemaVersion > current) issues.push(error(RULE_SCHEMA_TOO_NEW, s.unit, '', `${at}, this app writes version ${current}; update the app`));
  }
  if (issues.length) throw new RuleChangeSetRefused(issues);
  return units;
}

/** Product types in slug order (code units), then the shared units in their fixed order. */
function unitOrder(keys: Iterable<string>): string[] {
  const pt = productTypeUnitKey('');
  const all = [...new Set(keys)];
  const types = all.filter((k) => k.startsWith(pt)).sort((a, b) => compareSlugs(a.slice(pt.length), b.slice(pt.length)));
  const shared = SHARED_UNIT_NAMES.map(sharedUnitKey).filter((k) => all.includes(k));
  return [...types, ...shared];
}

export function applyRuleChangeSet(
  handle: Pick<DbHandle, 'db' | 'sqlite'>,
  nextData: StandardRuleData,
  options: ApplyRuleChangeSetOptions,
  schema: RuleSchemaContext = DEFAULT_RULE_SCHEMA,
): RuleChangeSetResult {
  // Checked before the source list, so a source a later plan adds (ui, import, undo) can never write blind.
  const source = String((options as { source?: unknown }).source);
  if (!isRebuildableRuleSource(source) && options.expectedVersion === undefined) {
    throw new TypeError(
      `applyRuleChangeSet: expectedVersion is required for source ${JSON.stringify(source)} (only ${REBUILDABLE_RULE_SOURCES.join(', ')} write without it)`,
    );
  }
  const parsedOptions = Options.safeParse(options);
  if (!parsedOptions.success) {
    throw new TypeError(`applyRuleChangeSet: ${parsedOptions.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  }
  const opts = parsedOptions.data;
  const next = nextUnits(nextData);
  const at = opts.at ?? nowIso();

  const write = handle.sqlite.transaction((): RuleChangeSetResult => {
    const rulesVersion = readRulesVersion(handle);
    if (opts.expectedVersion !== undefined && opts.expectedVersion !== rulesVersion) {
      const why = `the rules changed since they were read (expected version ${opts.expectedVersion}, now ${rulesVersion}); reload and apply again`;
      throw new RuleChangeSetRefused([error(RULES_VERSION_CONFLICT, WHOLE_RULES_UNIT, '', why)]);
    }
    const stored = storedUnits(handle, schema);
    const changes: StoredRuleChange[] = [];
    const writes = { remove: [] as string[], productTypes: [] as ReturnType<typeof productTypeToRow>[], shared: [] as ReturnType<typeof sharedUnitToRow>[] };
    for (const unit of unitOrder([...stored.keys(), ...next.keys()])) {
      const before = stored.get(unit);
      const after = next.get(unit);
      const version = after ? schema.versions[after.kind] : 0;
      const unitDiff = unitChanges(unit, before && { payload: before.payload, version: before.schemaVersion }, after && { payload: after.payload, version });
      if (!unitDiff.length) continue;
      changes.push(...unitDiff);
      if (before) writes.remove.push(unit);
      if (after?.kind === 'product-type') writes.productTypes.push(productTypeToRow(after.payload as ProductType, version, at));
      else if (after) writes.shared.push(sharedUnitToRow(after.kind, after.payload, version, at));
    }
    if (!changes.length) return { changeSetId: null, changes: [], rulesVersion };
    writeUnitRows(handle, writes);
    const header = { at, actor: opts.actor, source: opts.source, reason: opts.reason ?? null, sourceRef: opts.sourceRef ?? null };
    const done = insertRuleChangeSet(handle, header, changes);
    return { changeSetId: done.changeSetId, changes, rulesVersion: done.rulesVersion };
  });
  return write.immediate();
}
