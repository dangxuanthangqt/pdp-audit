// The history half of every rules write: one `rule_change_sets` row, one `rule_changes` row per change, and
// `meta.rules_version + 1`, all on the caller's transaction (applyRuleChangeSet, upgradeStoredRules). Each change keeps
// the schema version of its own old and new payload, so the history is never rewritten by a later upgrade.

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { DbHandle } from '@/lib/db/client';
import { meta } from '@/lib/db/schema/meta';
import { ruleChanges, ruleChangeSets, RULES_VERSION_META_KEY } from '@/lib/db/schema/rules';
import { diffRuleValues } from './rule-value-diff';

/**
 * Where a change set comes from. Checked here, not in SQL, so a new source needs no migration. `upgrade` is written
 * only by upgradeStoredRules (the app itself, not a person). `import` (a rules file), `ui` (an edit on screen) and
 * `undo` (the reverse of an earlier set) are written from a draft (lib/rules/edit/apply-rule-draft.ts): changes made by
 * a person, so none of them is rebuildable and each needs `expectedVersion`.
 */
export const RULE_CHANGE_SOURCES = ['python-sync', 'seed', 'upgrade', 'import', 'ui', 'undo'] as const;
export const RuleChangeSource = z.enum(RULE_CHANGE_SOURCES);
export type RuleChangeSource = z.output<typeof RuleChangeSource>;

/**
 * Sources the app writes on its own (a sync from the original files until the cutover, the seed of an empty database,
 * the app's own schema upgrade). Only these may write without `expectedVersion`; `db:rollback-rules` and the
 * RULE_WITHOUT_DECISION reading of the history treat every other source as a change made in the app.
 */
export const REBUILDABLE_RULE_SOURCES: readonly RuleChangeSource[] = ['python-sync', 'seed', 'upgrade'];
export const isRebuildableRuleSource = (source: string): boolean => (REBUILDABLE_RULE_SOURCES as readonly string[]).includes(source);

export interface StoredRuleChange {
  readonly unit: string;
  readonly path: string;
  /** undefined = absent before (added). */
  readonly old: unknown;
  /** undefined = absent after (removed). */
  readonly new: unknown;
  readonly oldSchemaVersion: number | null;
  readonly newSchemaVersion: number | null;
  /** Index of a removed list element in the old list (keyed and word lists), else null. */
  readonly oldPosition: number | null;
  /** Index of an added list element in the new list (keyed and word lists), else null. */
  readonly newPosition: number | null;
}

export interface ChangeSetHeader {
  at: string;
  actor: string;
  source: RuleChangeSource;
  reason: string | null;
  sourceRef: string | null;
}

type Db = Pick<DbHandle, 'db'>;

/** `meta.rules_version` as stored ('0' when there is none yet): what a rule source reports as its version. */
export function readRulesVersionText(h: Db): string {
  return h.db.select({ value: meta.value }).from(meta).where(eq(meta.key, RULES_VERSION_META_KEY)).get()?.value ?? '0';
}

/** `meta.rules_version` as a number; a value that is not a whole number is refused, never guessed. */
export function readRulesVersion(h: Db): number {
  const text = readRulesVersionText(h);
  if (!/^(0|[1-9]\d*)$/.test(text)) throw new Error(`meta.rules_version is not a whole number: ${JSON.stringify(text)}`);
  return Number(text);
}

interface Side {
  payload: unknown;
  version: number;
}

/** Changes of one unit: '' for a unit added or removed as a whole, else every changed leaf. */
export function unitChanges(unit: string, before: Side | undefined, after: Side | undefined): StoredRuleChange[] {
  if (!before && !after) return [];
  if (!before || !after) {
    const versions = { oldSchemaVersion: before?.version ?? null, newSchemaVersion: after?.version ?? null };
    return [{ unit, path: '', old: before?.payload, new: after?.payload, ...versions, oldPosition: null, newPosition: null }];
  }
  return diffRuleValues(before.payload, after.payload).map((c) => ({
    unit,
    path: c.path,
    old: c.old,
    new: c.new,
    oldSchemaVersion: c.old === undefined ? null : before.version,
    newSchemaVersion: c.new === undefined ? null : after.version,
    oldPosition: c.oldPosition ?? null,
    newPosition: c.newPosition ?? null,
  }));
}

const INSERT_CHUNK = 500;
const json = (v: unknown): string | null => (v === undefined ? null : JSON.stringify(v));

/** Write the change set and its changes, bump `rules_version`; returns the set id and the new version. */
export function insertRuleChangeSet(h: Db, header: ChangeSetHeader, changes: readonly StoredRuleChange[]): { changeSetId: number; rulesVersion: number } {
  const rulesVersion = readRulesVersion(h) + 1;
  const { id } = h.db.insert(ruleChangeSets).values(header).returning({ id: ruleChangeSets.id }).get();
  const rows = changes.map((c) => ({
    changeSetId: id,
    unit: c.unit,
    path: c.path,
    oldJson: json(c.old),
    newJson: json(c.new),
    oldSchemaVersion: c.oldSchemaVersion,
    newSchemaVersion: c.newSchemaVersion,
    oldPosition: c.oldPosition,
    newPosition: c.newPosition,
  }));
  // Chunks keep each INSERT far below SQLite's bound-parameter limit, however many leaves a sync changes.
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) h.db.insert(ruleChanges).values(rows.slice(i, i + INSERT_CHUNK)).run();
  h.db
    .insert(meta)
    .values({ key: RULES_VERSION_META_KEY, value: String(rulesVersion) })
    .onConflictDoUpdate({ target: meta.key, set: { value: String(rulesVersion) } })
    .run();
  return { changeSetId: id, rulesVersion };
}
