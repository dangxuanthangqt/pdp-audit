// Bring the stored rule rows to the current schema version of their kind, for good: every row below the current
// version is upgraded with upgradePayload (the steps of rule-upgrade-steps.ts), then, in ONE BEGIN IMMEDIATE
// transaction, the rows are rewritten together with ONE change set `source: 'upgrade'` (leaf diff like every change
// set, each side with its own schema version: the history keeps the payload as it was stored) and `rules_version + 1`.
//
//   no row below the current version     → nothing done (idempotent)
//   a row newer than this app            → RULE_SCHEMA_TOO_NEW, nothing written (written by a newer app: update it)
//   a row that cannot be read or upgraded → its issue, nothing written (not even the rows that did upgrade)
//
// Rows already at the current version are left alone, even when they are broken: the database source reports those.
// Runs before the seed of an empty database (`ensureRulesSeeded`), because applyRuleChangeSet refuses older rows.

import type { DbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { DEFAULT_RULE_SCHEMA, productTypeToRow, readStoredUnits, sharedUnitToRow, writeUnitRows, type RuleSchemaContext, type UnitRowWrites } from '../history/rule-rows-mapping';
import { insertRuleChangeSet, unitChanges, type StoredRuleChange } from '../history/write-rule-change-set';
import type { RuleIssue } from '../rule-issue';
import type { ProductType } from '../standard/schemas-product-type';
import { UPGRADE_REASON_PREFIX } from '../rule-provenance-phrases';
import { upgradePayload } from './upgrade-rule-payload';

export interface UpgradeStoredRulesResult {
  changeSetId: number | null;
  /** Unit keys rewritten at the current version. */
  upgraded: string[];
  /** Blocking issues; when not empty nothing was written. */
  issues: RuleIssue[];
}

export interface UpgradeStoredRulesOptions {
  /** Who runs it (default `app`: the app upgrades its own storage). */
  actor?: string;
  /** Timestamp of the change set and the rows (default nowIso()). */
  at?: string;
}

export function upgradeStoredRules(
  handle: Pick<DbHandle, 'db' | 'sqlite'>,
  schema: RuleSchemaContext = DEFAULT_RULE_SCHEMA,
  opts: UpgradeStoredRulesOptions = {},
): UpgradeStoredRulesResult {
  const at = opts.at ?? nowIso();
  const run = handle.sqlite.transaction((): UpgradeStoredRulesResult => {
    const issues: RuleIssue[] = [];
    const changes: StoredRuleChange[] = [];
    const steps: string[] = [];
    const writes: UnitRowWrites = { remove: [], productTypes: [], shared: [] };
    for (const s of readStoredUnits(handle)) {
      if (s.kind === null) continue;
      const current = schema.versions[s.kind];
      if (s.schemaVersion === current) continue;
      if (s.issues.length) {
        issues.push(...s.issues);
        continue;
      }
      const up = upgradePayload(s.kind, s.schemaVersion, s.payload, schema.steps, { currentVersion: current, unit: s.unit });
      if ('issues' in up) {
        issues.push(...up.issues);
        continue;
      }
      const leaves = unitChanges(s.unit, { payload: s.payload, version: s.schemaVersion }, { payload: up.payload, version: current });
      // A step that changes no value still changes how the unit is stored: record the unit, old and new version.
      const whole = { unit: s.unit, path: '', old: s.payload, new: up.payload, oldSchemaVersion: s.schemaVersion, newSchemaVersion: current, oldPosition: null, newPosition: null };
      changes.push(...(leaves.length ? leaves : [whole]));
      steps.push(`${s.unit} ${s.schemaVersion} → ${current}`);
      writes.remove.push(s.unit);
      if (s.kind === 'product-type') writes.productTypes.push(productTypeToRow(up.payload as ProductType, current, at));
      else writes.shared.push(sharedUnitToRow(s.kind, up.payload, current, at));
    }
    if (issues.length) return { changeSetId: null, upgraded: [], issues };
    if (!writes.remove.length) return { changeSetId: null, upgraded: [], issues: [] };
    writeUnitRows(handle, writes);
    const header = { at, actor: opts.actor ?? 'app', source: 'upgrade' as const, reason: `${UPGRADE_REASON_PREFIX}${summary(steps)}`, sourceRef: null };
    const { changeSetId } = insertRuleChangeSet(handle, header, changes);
    return { changeSetId, upgraded: writes.remove, issues: [] };
  });
  return run.immediate();
}

/** `shared/thresholds 1 → 2`, or `72 product types 1 → 2, shared/spelling 1 → 2` (one line however many rows). */
function summary(steps: readonly string[]): string {
  const types = steps.filter((s) => s.startsWith('product-types/'));
  if (types.length < 2) return steps.join(', ');
  const byVersions = new Map<string, number>();
  for (const s of types) {
    const versions = s.replace(/^\S+ /, '');
    byVersions.set(versions, (byVersions.get(versions) ?? 0) + 1);
  }
  const typeLines = [...byVersions].map(([versions, n]) => `${n} product types ${versions}`);
  return [...typeLines, ...steps.filter((s) => !s.startsWith('product-types/'))].join(', ');
}
