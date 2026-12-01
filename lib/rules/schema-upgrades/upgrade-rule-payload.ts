// Bring a stored unit payload (database row, export file entry) to the current shape of its kind: run the upgrade
// steps of that kind from the stored version, one version at a time, then parse the result with the current schema.
// Pure; the database layer (phase 03) writes upgraded rows back and keeps the history as stored.
//
//   stored version > current            → RULE_SCHEMA_TOO_NEW (written by a newer app: update the app)
//   not a whole number >= 1, no step to
//   the next version, or a step failing → RULE_SCHEMA_UNKNOWN
//   current schema rejects the result   → UNIT_SCHEMA_INVALID with the field path

import { RULE_SCHEMA_TOO_NEW, RULE_SCHEMA_UNKNOWN, sharedUnitKey, type RuleIssue } from '../rule-issue';
import { parseUnitPayload, productTypeUnitOf, type RuleUnitValue } from '../standard/parse-standard-units';
import { CURRENT_SCHEMA_VERSION, type RuleUnitKind } from './rule-schema-versions';
import { RULE_UPGRADE_STEPS, type RuleUpgradeStep } from './rule-upgrade-steps';

export interface UpgradeOptions {
  /** Version to reach (default CURRENT_SCHEMA_VERSION[kind]); tests use it with their own steps. */
  currentVersion?: number;
  /** Unit key for the issues when the caller knows it (default: from the payload). */
  unit?: string;
}

export type UpgradeResult<K extends RuleUnitKind> = { version: number; payload: RuleUnitValue<K> } | { issues: RuleIssue[] };

export function upgradePayload<K extends RuleUnitKind>(
  kind: K,
  version: number,
  payload: unknown,
  steps: readonly RuleUpgradeStep[] = RULE_UPGRADE_STEPS,
  options: UpgradeOptions = {},
): UpgradeResult<K> {
  const unit = options.unit ?? (kind === 'product-type' ? productTypeUnitOf(payload) : sharedUnitKey(kind));
  const current = options.currentVersion ?? CURRENT_SCHEMA_VERSION[kind];
  const fail = (code: string, message: string): UpgradeResult<K> => ({ issues: [{ severity: 'error', code, unit, path: '', message }] });

  if (!Number.isInteger(version) || version < 1) return fail(RULE_SCHEMA_UNKNOWN, `schema version ${version} is not a whole number >= 1`);
  if (version > current) {
    return fail(RULE_SCHEMA_TOO_NEW, `stored with schema version ${version}, this app reads up to version ${current}; update the app`);
  }
  let value = payload;
  for (let v = version; v < current; v++) {
    const from = steps.filter((s) => s.kind === kind && s.from === v);
    if (from.length === 0) return fail(RULE_SCHEMA_UNKNOWN, `no upgrade step from schema version ${v} to ${v + 1}`);
    if (from.length > 1) return fail(RULE_SCHEMA_UNKNOWN, `${from.length} upgrade steps from schema version ${v}; expected one`);
    const step = from[0]!;
    if (step.to !== v + 1) return fail(RULE_SCHEMA_UNKNOWN, `the upgrade step from schema version ${v} goes to ${step.to}; expected ${v + 1}`);
    try {
      // A copy before the first step: a step that mutates its argument must not change the caller's stored payload.
      value = step.upgrade(v === version ? structuredClone(value) : value);
    } catch (err) {
      return fail(RULE_SCHEMA_UNKNOWN, `upgrade step ${v} → ${v + 1} failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  const res = parseUnitPayload(kind, value, unit);
  return 'issues' in res ? res : { version: current, payload: res.value };
}
