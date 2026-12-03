// One problem found in the rules, pointed at the editable unit and the field inside it, so a page (and later an edit
// form) can show it next to the right cell. Shared by the catalog (phase 01), the standard model (this folder's
// `standard/`), the database source (phase 03) and the cross-unit checks (phase 05).
//
//   unit    = unit key: `product-types/<slug>`, `shared/<name>`, `catalog/<ID>`
//   path    = field inside the unit in the history's grammar (history/rule-path.ts, keyedIssuePath): list elements by
//             their natural key when it is unique, else by index: `price.prices.non_license`,
//             `price.packs[size=3,subtype=light_up].size`, `occasions[occasion=Kwanzaa].range`, `trademarks[1].word`
//             ('' = the whole unit)
//   message = short English sentence for the reader
//
// A problem about a configuration that has no unit (yet): unit WHOLE_RULES_UNIT (`rules`) and path = the configuration
// name as is (not a field path), e.g. `rules › Unassigned: …`. An issue never names a unit that does not exist.
//
// There is no file path here: where a unit is stored is added only when it is displayed.
//
// INTERNAL prefix `compiled/<file>` (e.g. `compiled/retailPrices`): an old-format object the compiler built that its
// old schema refused (COMPILED_SHAPE_INVALID). It is not an editable unit, has no page or history entry, and consumers
// must never resolve it to one: show it as is (it means a compiler bug, the checks are blocked).

import type { z } from 'zod';
import { keyedIssuePath } from './history/keyed-issue-path';
import { withHiddenDetail, zodIssueDetail, type RuleIssueDetail } from './rule-issue-detail';

export type { RuleIssueDetail } from './rule-issue-detail';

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
  /** A schema problem: what Zod knew, so a screen can say it in the reader's language (see rule-issue-detail.ts). */
  readonly detail?: RuleIssueDetail;
}

/** Codes raised by the model and the compiler; the cross-unit checks (phase 05) use the same ones for the same faults. */
export const UNIT_SCHEMA_INVALID = 'UNIT_SCHEMA_INVALID';
export const RULE_SCHEMA_TOO_NEW = 'RULE_SCHEMA_TOO_NEW';
export const RULE_SCHEMA_UNKNOWN = 'RULE_SCHEMA_UNKNOWN';
export const COMPILED_SHAPE_INVALID = 'COMPILED_SHAPE_INVALID';
export const UNKNOWN_PATTERN_SET = 'UNKNOWN_PATTERN_SET';
/** A title pattern the checker cannot compile (a `[` without its `]` or the other way round): every scan would fail. */
export const NAME_PATTERN_INVALID = 'NAME_PATTERN_INVALID';
/** A title pattern with more than 3 free parts (`{name}` / `{recipient}`): matching a title that does not fit it takes very long (the cost grows about 20 times per part). */
export const NAME_PATTERN_TOO_COMPLEX = 'NAME_PATTERN_TOO_COMPLEX';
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

/** Structured path → path text without the value at hand: list elements by index, keys escaped (keyedIssuePath). */
export function issuePath(parts: readonly PropertyKey[]): string {
  return keyedIssuePath(undefined, parts);
}

/** Joins a parent path and a child path, both path texts (rule-path.ts grammar). */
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
function flatten(issue: ZodIssue, base: readonly PropertyKey[]): { path: readonly PropertyKey[]; leaf: ZodIssue }[] {
  const at = [...base, ...issue.path];
  if (issue.code === 'invalid_key' && issue.issues.length) return issue.issues.flatMap((i) => flatten(i, at));
  if (issue.code === 'invalid_union' && issue.errors.length) {
    const deeper = issue.errors.filter((branch) => !branch.some((i) => i.path.length === 0 && (i.code === 'invalid_type' || i.code === 'invalid_value')));
    if (deeper.length === 1) return deeper[0]!.flatMap((i) => flatten(i, at));
  }
  return [{ path: at, leaf: issue }];
}

/**
 * Every problem of a failed `safeParse`, as `RuleIssue`s of one unit (`pathPrefix` = where the parsed value sits).
 * `value` = the input that was parsed: list elements are then named by their key (keyedIssuePath), else by index.
 */
export function ruleIssuesFromZod(
  error: z.ZodError,
  opts: { unit: string; code?: string; severity?: RuleIssueSeverity; pathPrefix?: string; value?: unknown },
): RuleIssue[] {
  const { unit, code = UNIT_SCHEMA_INVALID, severity = 'error', pathPrefix = '', value } = opts;
  const found = 'value' in opts ? { value } : null;
  return error.issues.flatMap((issue) =>
    flatten(issue, []).map((f) =>
      withHiddenDetail({ severity, code, unit, path: joinIssuePath(pathPrefix, keyedIssuePath(value, f.path)), message: f.leaf.message }, zodIssueDetail(f.leaf, f.path, found)),
    ),
  );
}

// Cross-unit checks (phase 05, lib/rules/standard/validate-*.ts). Blocking or not: lib/rules/standard/issue-severity.ts.
/** shared/odoo-columns has no column for a field Python reads with `ix[...]` (record_id, the 2 bundle component fields). */
export const ODOO_COLUMN_REQUIRED_MISSING = 'ODOO_COLUMN_REQUIRED_MISSING';
/** shared/odoo-columns has no column for another record field: that field is always empty (no sku: every row skipped). */
export const ODOO_COLUMN_FIELD_MISSING = 'ODOO_COLUMN_FIELD_MISSING';
/** Two fields of shared/odoo-columns read the same header. */
export const ODOO_COLUMN_DUPLICATE_HEADER = 'ODOO_COLUMN_DUPLICATE_HEADER';
/** An occasion's `fixed`, `range` or `rule` that the calendar's date reader refuses (that occasion gets no date from it). */
export const SEASON_DATE_RULE_INVALID = 'SEASON_DATE_RULE_INVALID';
/** A word of `excluded` that is also an occasion of shared/seasons. */
export const SEASON_OCCASION_ALSO_EXCLUDED = 'SEASON_OCCASION_ALSO_EXCLUDED';
/** One bubble twice under one parent (handles compared in lower case, as stored). */
export const CHILDREN_DUPLICATE_HANDLE = 'CHILDREN_DUPLICATE_HANDLE';
/** A word list holding one word twice (`"a"` and `{value: "a"}` are the same word). */
export const DUPLICATE_LIST_VALUE = 'DUPLICATE_LIST_VALUE';
/** A pack of a product type that an earlier pack always shadows (same size, same or no subtype first). */
export const PACK_KEY_OVERLAP = 'PACK_KEY_OVERLAP';
/** A card + bouquet pair priced twice (the checks take the first one). */
export const CARD_BOUQUET_DUPLICATE = 'CARD_BOUQUET_DUPLICATE';
/** An active catalog rule names a shared key (`shared:<unit>.<key>`) that has no value. */
export const CATALOG_PARAM_DANGLING = 'CATALOG_PARAM_DANGLING';
/** Packs on a product type whose price method is not `pack`: never read. */
export const UNUSED_PACKS = 'UNUSED_PACKS';
/** A shared key with a value that no active catalog rule names. */
export const UNUSED_SHARED_PARAM = 'UNUSED_SHARED_PARAM';
/** One title pattern in two product types that do not share it through a pattern set. */
export const NAME_PATTERN_OVERLAP = 'NAME_PATTERN_OVERLAP';
/** An audited product type without a price rule (its products get NO_REFERENCE). */
export const NO_PRICE_RULE = 'NO_PRICE_RULE';
/** An audited product type without a name rule (its titles get NO_REFERENCE). */
export const NO_NAME_RULE = 'NO_NAME_RULE';
/** A price method used by a product type without exactly one active PRICE-REF-* rule (unit WHOLE_CATALOG_UNIT). */
export const PRICE_METHOD_RULE = 'PRICE_METHOD_RULE';
/** Info: a price nobody confirmed yet (`unknown`). */
export const NULL_PRICE_UNCONFIRMED = 'NULL_PRICE_UNCONFIRMED';
/** Info: a unit, or an entry of one of its lists, without a `decision`. */
export const RULE_WITHOUT_DECISION = 'RULE_WITHOUT_DECISION';
/** Warning by meaning: a price that moved by more than half, or is zero (lib/rules/edit/semantic/semantic-warnings.ts). */
export const SEMANTIC_PRICE_JUMP = 'SEMANTIC_PRICE_JUMP';
/** Warning by meaning: a number of shared/thresholds that moved by more than half. */
export const SEMANTIC_THRESHOLD_JUMP = 'SEMANTIC_THRESHOLD_JUMP';
/** Warning by meaning: a keyword just added with 3 characters or fewer (it matches too much). */
export const SEMANTIC_KEYWORD_SHORT = 'SEMANTIC_KEYWORD_SHORT';
/** A configuration of the Odoo products without a product type (rules page only: it needs the database). */
export const CONFIGURATION_WITHOUT_PROFILE = 'CONFIGURATION_WITHOUT_PROFILE';
