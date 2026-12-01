// One problem found in the rules, pointed at the editable unit and the field inside it, so a page (and later an edit
// form) can show it next to the right cell. Shared by the catalog (phase 01), the standard model (this folder's
// `standard/`), the database source (phase 03) and the cross-unit checks (phase 05).
//
//   unit    = unit key: `product-types/<slug>`, `shared/<name>`, `catalog/<ID>`
//   path    = field inside the unit, `price.prices.non_license`, `price.packs[1].size` ('' = the whole unit)
//   message = short English sentence for the reader
//
// There is no file path here: where a unit is stored is added only when it is displayed.
//
// INTERNAL prefix `compiled/<file>` (e.g. `compiled/retailPrices`): an old-format object the compiler built that its
// old schema refused (COMPILED_SHAPE_INVALID). It is not an editable unit, has no page or history entry, and consumers
// must never resolve it to one: show it as is (it means a compiler bug, the checks are blocked).

import type { z } from 'zod';

/** `error` blocks (no checking on these rules), `warning` is shown, `info` is only counted. */
export type RuleIssueSeverity = 'error' | 'warning' | 'info';

export interface RuleIssue {
  readonly severity: RuleIssueSeverity;
  /** Stable code, e.g. `UNIT_SCHEMA_INVALID`, `RULE_SCHEMA_TOO_NEW`. */
  readonly code: string;
  readonly unit: string;
  readonly path: string;
  readonly message: string;
  /** Other units a cross-unit check involves (phase 05 filters `validateUnitChange` results with it). */
  readonly related?: readonly string[];
}

/** Codes raised by the model and the compiler; the cross-unit checks (phase 05) use the same ones for the same faults. */
export const UNIT_SCHEMA_INVALID = 'UNIT_SCHEMA_INVALID';
export const RULE_SCHEMA_TOO_NEW = 'RULE_SCHEMA_TOO_NEW';
export const RULE_SCHEMA_UNKNOWN = 'RULE_SCHEMA_UNKNOWN';
export const COMPILED_SHAPE_INVALID = 'COMPILED_SHAPE_INVALID';
export const UNKNOWN_PATTERN_SET = 'UNKNOWN_PATTERN_SET';
/** Two product types with one configuration or one slug. */
export const DUPLICATE_CONFIGURATION = 'DUPLICATE_CONFIGURATION';
export const SEASON_DUPLICATE_OCCASION = 'SEASON_DUPLICATE_OCCASION';
export const CHILDREN_DUPLICATE_PARENT = 'CHILDREN_DUPLICATE_PARENT';
export const ODOO_COLUMN_DUPLICATE_FIELD = 'ODOO_COLUMN_DUPLICATE_FIELD';
/** Any other keyed list whose key repeats (pack size, manual price, trademark word, recipient): an old map entry would be lost. */
export const DUPLICATE_LIST_KEY = 'DUPLICATE_LIST_KEY';

/** Catalog (phase 01): a catalog file or folder that cannot be read or is not a list of rules. */
export const CATALOG_FILE_INVALID = 'CATALOG_FILE_INVALID';
/** Catalog: two rules with one code. */
export const CATALOG_DUPLICATE_ID = 'CATALOG_DUPLICATE_ID';
/** Catalog: two rules of one area with one `order`. */
export const CATALOG_DUPLICATE_ORDER = 'CATALOG_DUPLICATE_ORDER';
/** Catalog: an automatic check item that no active rule describes (unit `catalog`, path `check_items.<item>`). */
export const CATALOG_ITEM_UNCOVERED = 'CATALOG_ITEM_UNCOVERED';
/** Catalog: a price method (or the "not audited" case) that no active rule applies to (unit `catalog`, path `applies_to`). */
export const CATALOG_APPLIES_TO_UNCOVERED = 'CATALOG_APPLIES_TO_UNCOVERED';

/** Database rules (phase 03): the tables hold no rule at all (unit WHOLE_RULES_UNIT). */
export const RULES_EMPTY = 'RULES_EMPTY';
/** Database rules (warning): the shared units are there but no product type is (unit WHOLE_RULES_UNIT). */
export const RULES_NO_PRODUCT_TYPES = 'RULES_NO_PRODUCT_TYPES';
/** Database rules: a JSON column of a rule row does not parse (hand edit, disk fault); `path` = the field it holds. */
export const RULE_STORED_JSON_INVALID = 'RULE_STORED_JSON_INVALID';
/** Database rules: a write expected another rules version, someone changed the rules since they were read. */
export const RULES_VERSION_CONFLICT = 'RULES_VERSION_CONFLICT';
/** Database rules: a write found rows of an older schema version (upgradeStoredRules must run first). */
export const RULES_NEED_UPGRADE = 'RULES_NEED_UPGRADE';
/** Unit key of an issue about the rules as a whole (empty tables, version conflict), not about one unit. */
export const WHOLE_RULES_UNIT = 'rules';

/** Python import (phase 04): new rules could not be imported; the tables still hold older ones (checks are blocked). */
export const RULES_STALE = 'RULES_STALE';
/** Python import (warning): an audited configuration without a display group (shown as `ungrouped`). */
export const PROFILE_UNGROUPED = 'PROFILE_UNGROUPED';

export const productTypeUnitKey = (slug: string): string => `product-types/${slug}`;
export const sharedUnitKey = (name: string): string => `shared/${name}`;
export const catalogUnitKey = (id: string): string => `catalog/${id}`;

/** `product-types/lovepop-card › price.prices.non_license: <message>` (`<unit>: <message>` for the whole unit). */
export function formatIssue(issue: Pick<RuleIssue, 'unit' | 'path' | 'message'>): string {
  return issue.path ? `${issue.unit} › ${issue.path}: ${issue.message}` : `${issue.unit}: ${issue.message}`;
}

/** Zod issue path → `price.packs[1].size`: keys joined with `.`, array indexes as `[n]`, keys are not quoted. */
export function issuePath(parts: readonly PropertyKey[]): string {
  let out = '';
  for (const p of parts) {
    if (typeof p === 'number') out += `[${p}]`;
    else out += out ? `.${String(p)}` : String(p);
  }
  return out;
}

/** Joins a parent path and a child path made by `issuePath`. */
export function joinIssuePath(parent: string, child: string): string {
  if (!parent) return child;
  if (!child) return parent;
  return child.startsWith('[') ? parent + child : `${parent}.${child}`;
}

type ZodIssue = z.core.$ZodIssue;

/**
 * A failed union reports only "Invalid input". When exactly one branch got past the type check (its problems are
 * deeper than the union itself), that branch is what the author meant: report its problems instead. A refused record
 * key reports "Invalid key in record": report why the key was refused, at the key.
 */
function flatten(issue: ZodIssue, base: readonly PropertyKey[]): { path: readonly PropertyKey[]; message: string }[] {
  const at = [...base, ...issue.path];
  if (issue.code === 'invalid_key' && issue.issues.length) return issue.issues.flatMap((i) => flatten(i, at));
  if (issue.code === 'invalid_union' && issue.errors.length) {
    const deeper = issue.errors.filter((branch) => !branch.some((i) => i.path.length === 0 && (i.code === 'invalid_type' || i.code === 'invalid_value')));
    if (deeper.length === 1) return deeper[0]!.flatMap((i) => flatten(i, at));
  }
  return [{ path: at, message: issue.message }];
}

/** Every problem of a failed `safeParse`, as `RuleIssue`s of one unit (`pathPrefix` = where the parsed value sits). */
export function ruleIssuesFromZod(
  error: z.ZodError,
  opts: { unit: string; code?: string; severity?: RuleIssueSeverity; pathPrefix?: string },
): RuleIssue[] {
  const { unit, code = UNIT_SCHEMA_INVALID, severity = 'error', pathPrefix = '' } = opts;
  return error.issues.flatMap((issue) =>
    flatten(issue, []).map((f) => ({ severity, code, unit, path: joinIssuePath(pathPrefix, issuePath(f.path)), message: f.message })),
  );
}
