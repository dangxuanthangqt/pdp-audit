// The one interchange format for rules (`npm run rules:export`, the seed of an empty database at the cutover, any later
// import, an Excel bridge included, converts to this first). JSON, 2-space indent, `\n` at the end:
//
//   { "format": "pdp-audit-rules", "format_version": 1, "scope": "full", "exported_at": "2026-12-01T10:00:00",
//     "rules_version": 42,
//     "units": [ { "unit": "product-types/lovepop-card", "kind": "product-type", "schema_version": 1, "value": {…} },
//                { "unit": "shared/seasons", "kind": "seasons", "schema_version": 1, "value": {…} } ] }
//
// Units: product types by slug (code units), then the 8 shared units in their fixed order; inside `value` the key order
// of the unit schema and the list order of the rules. `scope`: `full` = all the rules (on import, a unit absent from
// the file is removed); `partial` = only the units in the file (absent units are kept, never removed). `rules_version`
// is for reference only: an import compares with the database version read when the file was read. The catalog
// (defined in code) and the history (kept by database backups) are not part of it.

import type { RuleUnitKind } from '../schema-upgrades/rule-schema-versions';

export const RULE_FILE_FORMAT = 'pdp-audit-rules';
export const RULE_FILE_FORMAT_VERSION = 1;
export const RULE_FILE_SCOPES = ['full', 'partial'] as const;

export type RuleFileScope = (typeof RULE_FILE_SCOPES)[number];

/** The file's `format_version` is newer than this app reads (update the app). */
export const RULE_FILE_FORMAT_TOO_NEW = 'RULE_FILE_FORMAT_TOO_NEW';
/** Not a rules file, or a unit entry that contradicts itself (unit vs kind vs configuration), or a repeated unit. */
export const RULE_FILE_INVALID = 'RULE_FILE_INVALID';

/** One unit as the file stores it. */
export interface RuleFileUnitEntry {
  unit: string;
  kind: RuleUnitKind;
  schema_version: number;
  value: unknown;
}

export interface RuleFileHeaderValues {
  scope: RuleFileScope;
  /** The database `rules_version` the rules were read at (reference only). */
  rulesVersion: number;
  /** Local timestamp `YYYY-MM-DDTHH:MM:SS`; passed in, so the same model and values give the same bytes. */
  exportedAt: string;
}
