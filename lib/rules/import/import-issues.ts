// Problems the importer finds in the Python copies or in rules-sync/annotations.yaml. Each one names the unit it is
// about (`product-types/<slug>`, `shared/<name>`) or, for a whole file, the file itself (`rules/retail_prices.yaml`,
// `rules-sync/annotations.yaml`), and says how to fix it: the developer who runs `npm run rules:sync` reads it.

import type { RuleIssue } from '../rule-issue';

/** A copy cannot be read, is not YAML, or fails the old schema of its file. */
export const SOURCE_COPY_INVALID = 'SOURCE_COPY_INVALID';
/** A shape the survey of the Python files (phase 02) does not list: extend the survey, the model and the importer. */
export const SOURCE_SHAPE_UNKNOWN = 'SOURCE_SHAPE_UNKNOWN';
/** A configuration in more than one Cover/Inside list of description_rules.yaml (its meaning depends on list order). */
export const COVER_INSIDE_CONFLICT = 'COVER_INSIDE_CONFLICT';
/** rules-sync/annotations.yaml cannot be read, or points at a configuration, unit or item that does not exist. */
export const ANNOTATION_INVALID = 'ANNOTATION_INVALID';

export const importError = (code: string, unit: string, path: string, message: string): RuleIssue => ({ severity: 'error', code, unit, path, message });

export const hasErrors = (issues: readonly RuleIssue[]): boolean => issues.some((i) => i.severity === 'error');
