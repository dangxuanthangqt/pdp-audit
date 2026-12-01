// Which rule problems block and which are only shown, before and after the cutover (plan 261201-1055 phase 05).
//
// Until the cutover the Python copies are the source of the rules, and Python runs with every oddity below: the app
// may not refuse to check while Python still checks. So only what makes the checkers' input impossible to build
// deterministically blocks (a unit's schema, empty or broken stored rules, a repeated key, an unknown pattern set, a
// compiled shape the old schemas refuse). Phase 09 sets RULES_SOURCE_OF_TRUTH = 'app': the rules are then edited in
// the app with no Python behind them, and 4 warnings become blocking (the `afterCutover` column).
//
// `error` blocks (no checking on these rules), `warning` is shown on the rules page, `info` is only counted.

import {
  CARD_BOUQUET_DUPLICATE, CATALOG_PARAM_DANGLING, CHILDREN_DUPLICATE_HANDLE, CHILDREN_DUPLICATE_PARENT, COMPILED_SHAPE_INVALID,
  CONFIGURATION_WITHOUT_PROFILE, DUPLICATE_CONFIGURATION, DUPLICATE_LIST_KEY, DUPLICATE_LIST_VALUE, NAME_PATTERN_OVERLAP,
  NO_NAME_RULE, NO_PRICE_RULE, NULL_PRICE_UNCONFIRMED, ODOO_COLUMN_DUPLICATE_FIELD, ODOO_COLUMN_DUPLICATE_HEADER,
  ODOO_COLUMN_FIELD_MISSING, ODOO_COLUMN_REQUIRED_MISSING, PACK_KEY_OVERLAP, PRICE_METHOD_RULE, PROFILE_UNGROUPED,
  RULE_SCHEMA_TOO_NEW, RULE_SCHEMA_UNKNOWN, RULE_STORED_JSON_INVALID, RULE_WITHOUT_DECISION, RULES_EMPTY,
  RULES_NEED_UPGRADE, RULES_NO_PRODUCT_TYPES, RULES_STALE, RULES_VERSION_CONFLICT, SEASON_DATE_RULE_INVALID,
  SEASON_DUPLICATE_OCCASION, SEASON_OCCASION_ALSO_EXCLUDED, SKIP_LIST_MISMATCH, UNIT_SCHEMA_INVALID, UNKNOWN_PATTERN_SET,
  UNUSED_PACKS, UNUSED_SHARED_PARAM,
  type RuleIssue, type RuleIssueSeverity,
} from '../rule-issue';

/** Where the rules are maintained: the Python copies (until the cutover) or the app (phase 09). */
export type RulesSourceOfTruth = 'python-copies' | 'app';

/** Phase 09 changes this value (and only this) to 'app'. */
export const RULES_SOURCE_OF_TRUTH: RulesSourceOfTruth = 'python-copies';

export interface IssueSeverityRow {
  readonly untilCutover: RuleIssueSeverity;
  readonly afterCutover: RuleIssueSeverity;
}

const always = (severity: RuleIssueSeverity): IssueSeverityRow => ({ untilCutover: severity, afterCutover: severity });
/** Python runs with it; the app blocks it once no Python is behind the rules. */
const blocksAfterCutover: IssueSeverityRow = { untilCutover: 'warning', afterCutover: 'error' };

export const ISSUE_SEVERITY = {
  // Blocking: the checkers' input cannot be built (or not deterministically).
  [UNIT_SCHEMA_INVALID]: always('error'),
  [RULE_SCHEMA_TOO_NEW]: always('error'),
  [RULE_SCHEMA_UNKNOWN]: always('error'),
  [ODOO_COLUMN_REQUIRED_MISSING]: always('error'),
  [SEASON_DUPLICATE_OCCASION]: always('error'),
  [CHILDREN_DUPLICATE_PARENT]: always('error'),
  [CHILDREN_DUPLICATE_HANDLE]: always('error'),
  [ODOO_COLUMN_DUPLICATE_FIELD]: always('error'),
  [DUPLICATE_LIST_KEY]: always('error'),
  [DUPLICATE_CONFIGURATION]: always('error'),
  [UNKNOWN_PATTERN_SET]: always('error'),
  [COMPILED_SHAPE_INVALID]: always('error'),
  // Raised by the database source and the importer (phases 03, 04).
  [RULES_EMPTY]: always('error'),
  [RULES_STALE]: always('error'),
  [RULE_STORED_JSON_INVALID]: always('error'),
  [RULES_VERSION_CONFLICT]: always('error'),
  [RULES_NEED_UPGRADE]: always('error'),
  [RULES_NO_PRODUCT_TYPES]: always('warning'),
  [PROFILE_UNGROUPED]: always('warning'),
  // Warnings that block after the cutover (phase 09).
  [ODOO_COLUMN_DUPLICATE_HEADER]: blocksAfterCutover,
  [PACK_KEY_OVERLAP]: blocksAfterCutover,
  [CARD_BOUQUET_DUPLICATE]: blocksAfterCutover,
  [SKIP_LIST_MISMATCH]: blocksAfterCutover,
  // Warnings. CATALOG_PARAM_DANGLING and PRICE_METHOD_RULE never appear on the real rules (validate-real-rules.test.ts).
  [ODOO_COLUMN_FIELD_MISSING]: always('warning'),
  [SEASON_DATE_RULE_INVALID]: always('warning'),
  [SEASON_OCCASION_ALSO_EXCLUDED]: always('warning'),
  [DUPLICATE_LIST_VALUE]: always('warning'),
  [CATALOG_PARAM_DANGLING]: always('warning'),
  [UNUSED_PACKS]: always('warning'),
  [UNUSED_SHARED_PARAM]: always('warning'),
  [NAME_PATTERN_OVERLAP]: always('warning'),
  [NO_PRICE_RULE]: always('warning'),
  [NO_NAME_RULE]: always('warning'),
  [PRICE_METHOD_RULE]: always('warning'),
  [CONFIGURATION_WITHOUT_PROFILE]: always('warning'),
  // Counted only. Phase 09 adds a warning for entries decided after the cutover date without a decision.
  [NULL_PRICE_UNCONFIRMED]: always('info'),
  [RULE_WITHOUT_DECISION]: always('info'),
} as const satisfies Record<string, IssueSeverityRow>;

export type SeverityCode = keyof typeof ISSUE_SEVERITY;

export const hasSeverityRow = (code: string): code is SeverityCode => Object.hasOwn(ISSUE_SEVERITY, code);

export function issueSeverity(code: SeverityCode, source: RulesSourceOfTruth = RULES_SOURCE_OF_TRUTH): RuleIssueSeverity {
  const row: IssueSeverityRow = ISSUE_SEVERITY[code];
  return source === 'app' ? row.afterCutover : row.untilCutover;
}

/** The issue with the table's severity for `source`; a code the table does not list keeps its own severity. */
export function withSeverity(issue: RuleIssue, source: RulesSourceOfTruth = RULES_SOURCE_OF_TRUTH): RuleIssue {
  if (!hasSeverityRow(issue.code)) return issue;
  const severity = issueSeverity(issue.code, source);
  return severity === issue.severity ? issue : { ...issue, severity };
}

export const isBlockingIssue = (issue: Pick<RuleIssue, 'severity'>): boolean => issue.severity === 'error';

/**
 * The rule units each consumer needs; phase 06 blocks a consumer only on a blocking issue of one of its units. The
 * Odoo load, the holidays job with the season pages, and the catalog job each read one shared unit (and the old file
 * compiled from it); the checking jobs (CHECKING_JOB_TYPES: scan, check, season) need every unit, `rules` included
 * (RULES_EMPTY, RULES_STALE). A missing unit (RULES_EMPTY) is the source's business: the unit is not there to read.
 */
export const UNITS_BY_JOB = {
  'odoo-load': ['shared/odoo-columns', 'compiled/odooColumns'],
  seasons: ['shared/seasons', 'compiled/seasons'],
  catalog: ['shared/collection-children', 'compiled/collectionChildren'],
  checks: 'all',
} as const satisfies Readonly<Record<string, readonly string[] | 'all'>>;

export type RulesJob = keyof typeof UNITS_BY_JOB;

/** Does this issue stop `job`? */
export function blocksJob(issue: Pick<RuleIssue, 'severity' | 'unit'>, job: RulesJob): boolean {
  const units: readonly string[] | 'all' = UNITS_BY_JOB[job];
  return isBlockingIssue(issue) && (units === 'all' || units.includes(issue.unit));
}

/** An issue of a check, with the table's severity until the cutover (`validateRuleSet` re-applies it for its source). */
export function checkIssue(code: SeverityCode, unit: string, path: string, message: string, related: readonly string[] = []): RuleIssue {
  return { severity: issueSeverity(code), code, unit, path, message, ...(related.length ? { related } : {}) };
}
