// Version of the stored shape of each unit kind. Every stored unit (database row, export file entry) carries the version
// it was written with; a reader upgrades older payloads step by step (rule-upgrade-steps.ts) before parsing them with
// the current schema, and refuses payloads newer than this app (RULE_SCHEMA_TOO_NEW).
//
// Bump a kind's version ONLY together with an upgrade step from the old version (see rule-upgrade-steps.ts).

import { SHARED_UNIT_NAMES, type SharedUnitName } from '../standard/schemas-shared';

/** `product-type` (one row per product type) and the 8 shared units, each a kind of its own. */
export const RULE_UNIT_KINDS = ['product-type', ...SHARED_UNIT_NAMES] as const;

export type RuleUnitKind = 'product-type' | SharedUnitName;

export const CURRENT_SCHEMA_VERSION: Readonly<Record<RuleUnitKind, number>> = {
  'product-type': 1,
  thresholds: 1,
  'title-keywords': 1,
  naming: 1,
  spelling: 1,
  recipients: 1,
  'odoo-columns': 1,
  seasons: 1,
  'collection-children': 1,
};

export const isRuleUnitKind = (kind: string): kind is RuleUnitKind => (RULE_UNIT_KINDS as readonly string[]).includes(kind);
