// Ordered upgrade steps of the stored rule shapes. Empty today: every kind is at version 1.
//
// Adding a step (changing the shape of a unit kind):
//   1. bump CURRENT_SCHEMA_VERSION[kind] in rule-schema-versions.ts from n to n + 1;
//   2. append `{ kind, from: n, to: n + 1, upgrade }` here, after the existing steps of that kind;
//   3. `upgrade` is pure: it takes a version-n payload and returns the version-(n + 1) payload, never mutating it;
//   4. tests/unit/rules/rule-schema-upgrade.test.ts checks the steps are consecutive and unique per kind.
// A step always stays inside its own kind. To split or merge units, create a new kind and change the importer instead.

import type { RuleUnitKind } from './rule-schema-versions';

export interface RuleUpgradeStep {
  readonly kind: RuleUnitKind;
  readonly from: number;
  readonly to: number;
  /** Version `from` payload → version `to` payload (pure). */
  readonly upgrade: (payload: unknown) => unknown;
}

export const RULE_UPGRADE_STEPS: readonly RuleUpgradeStep[] = [];
