// The one validation pipeline of every rules change (plan 261202-0025 phase 01): a rules file, an edit of one unit on
// screen, several units at once (an undo, a product type created from a new Odoo value). Pure: reads no database and no
// file; the catalog comes in with the current rules (`base`).
//
//   (a) structure + versions   file: readRuleFile (format, format_version, upgrade, unit schemas; a UTF-8 BOM is
//                              ignored); screen: unit parsers. First of all uploaded-value-guards.ts: `__proto__`
//                              keys, nesting deeper than any rule, a unit given twice
//   (b) allowed values         the enums of the unit schemas (inside (a))
//   (c) merge into a COPY      full file: an absent product type is removed; partial file / screen: only the units given
//   (d) whole-set checks       validateRuleSet with the repo catalog, severities of the app as source of the rules
//   (e) references + cross     inside (d): a file takes every issue; a screen change only those that concern its units
//                              (validateUnitChange for one unit, the same rule for several)
//   (f) warnings by meaning    from the difference, only when nothing blocks: a price that moved by more than half, a shared
//                              number that did, a keyword of 3 characters or fewer (semantic/semantic-warnings.ts)
//
// All or nothing: one blocking issue and `canApply` is false; the candidate (when the units could be read) and the
// difference still come back so the screen can show what the change would do. Warnings never block; info is dropped.
//
// Severities are ALWAYS those of the app as the source of the rules (issue-severity.ts `afterCutover`), which is
// RULES_SOURCE_OF_TRUTH since the cutover: the app database is the only source, so there is nothing to refuse while
// another source rules.

import { readRuleFile } from '../rule-file/read-rule-file';
import type { RuleFileScope } from '../rule-file/rule-file-format';
import { DEFAULT_RULE_SCHEMA, type RuleSchemaContext } from '../history/rule-rows-mapping';
import type { RuleIssue } from '../rule-issue';
import { withSeverity } from '../standard/issue-severity';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { validateUnitChange } from '../standard/validate-unit-change';
import { validateRuleSet, type StandardRuleSet } from '../standard/validate-standard-rules';
import type { FileUnitValue } from './issue-location';
import { mergeRuleUnits, type MergeUnit } from './merge-rule-file';
import { concernsChangedUnits, parseChangedUnit, type ChangedUnit } from './parse-changed-units';
import { diffRuleModels, type UnitDiff } from './rule-change-diff';
import { semanticWarnings } from './semantic/semantic-warnings';
import { forbiddenKeysInFile, forbiddenKeysInUnit, GUARD_SENTENCES, repeatedUnits } from './uploaded-value-guards';

export type RuleChange =
  | { readonly kind: 'file'; readonly text: string; readonly fileName: string }
  | ({ readonly kind: 'unit' } & ChangedUnit)
  | { readonly kind: 'units'; readonly units: readonly ChangedUnit[] };

export interface PreparedRuleFile {
  readonly fileName: string;
  readonly scope: RuleFileScope | null;
  /** The `rules_version` the file was exported at (reference only). */
  readonly rulesVersion: number | null;
  /** The file's `units` as written (index = position in the file), for issueLocation's file pointer. */
  readonly units: readonly FileUnitValue[];
}

export interface PreparedRuleChange {
  /** The whole rules after the change; null when nothing could be read (bad JSON, newer format, a unit that does not parse). */
  readonly candidate: StandardRuleData | null;
  readonly blocking: readonly RuleIssue[];
  readonly warnings: readonly RuleIssue[];
  readonly diff: readonly UnitDiff[];
  /** A candidate and no blocking issue. An empty `diff` is still applicable (nothing to write). */
  readonly canApply: boolean;
  /** Only for a file. */
  readonly file?: PreparedRuleFile;
}

export interface PrepareOptions {
  /** Upgrade steps and current versions (tests pass their own). */
  readonly schema?: RuleSchemaContext;
}

const APP = { sourceOfTruth: 'app' } as const;
const PRODUCT_TYPES = 'product-types/';

/** `detail` (non-enumerable on issues from ruleIssuesFromZod, see rule-issue-detail.ts) as a plain field. */
const withPlainDetail = (i: RuleIssue): RuleIssue => (i.detail && !Object.prototype.propertyIsEnumerable.call(i, 'detail') ? { ...i, detail: i.detail } : i);

function result(base: StandardRuleData, candidate: StandardRuleData | null, issues: readonly RuleIssue[], file?: PreparedRuleFile): PreparedRuleChange {
  const shown = issues.map((i) => withSeverity(withPlainDetail(i), APP.sourceOfTruth));
  const blocking = shown.filter((i) => i.severity === 'error');
  const diff = candidate ? diffRuleModels(base, candidate) : [];
  // (f) warnings by meaning, on what changed, once nothing blocks (semantic-warnings.ts): a slip the structure checks cannot see.
  const bySense = candidate && blocking.length === 0 ? semanticWarnings(diff) : [];
  const warnings = [...shown.filter((i) => i.severity === 'warning'), ...bySense];
  return { candidate, blocking, warnings, diff, canApply: candidate !== null && blocking.length === 0, ...(file && { file }) };
}

function fileUnitsOf(json: unknown): FileUnitValue[] {
  const units = json !== null && typeof json === 'object' ? (json as { units?: unknown }).units : undefined;
  if (!Array.isArray(units)) return [];
  return units.map((e: unknown) => {
    const entry = (e !== null && typeof e === 'object' ? e : {}) as { unit?: unknown; value?: unknown };
    return { unit: typeof entry.unit === 'string' ? entry.unit : '', value: entry.value };
  });
}

const BOM = '\uFEFF';

function prepareFile(base: StandardRuleSet, raw: string, fileName: string, schema: RuleSchemaContext): PreparedRuleChange {
  const text = raw.startsWith(BOM) ? raw.slice(BOM.length) : raw; // Windows editors save JSON with one
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined; // readRuleFile reports it
  }
  const forbidden = forbiddenKeysInFile(json);
  if (forbidden.length) {
    // Too deep: keep only the unit keys, so the result stays serialisable (JSON.stringify would overflow on the value).
    const tooDeep = forbidden.some((i) => i.message === GUARD_SENTENCES.tooDeep);
    const units = fileUnitsOf(json).map((u) => (tooDeep ? { unit: u.unit, value: undefined } : u));
    return result(base.data, null, forbidden, { fileName, scope: null, rulesVersion: null, units });
  }
  const read = readRuleFile(text, schema);
  const file: PreparedRuleFile = { fileName, scope: read.scope, rulesVersion: read.rulesVersion, units: fileUnitsOf(json) };
  if (read.scope === null) return result(base.data, null, read.issues, file);
  const readKeys = new Set(read.units.map((u) => u.unit));
  const unreadable = new Set(read.issues.map((i) => i.unit).filter((u) => u.startsWith(PRODUCT_TYPES) && !readKeys.has(u)));
  const units: MergeUnit[] = read.units.map((u) => ({ unit: u.unit, value: u.value }));
  const candidate = mergeRuleUnits(base.data, units, read.scope, unreadable);
  return result(base.data, candidate, [...read.issues, ...validateRuleSet({ catalog: base.catalog, data: candidate }, APP)], file);
}

function prepareUnits(base: StandardRuleSet, changes: readonly ChangedUnit[], single: boolean): PreparedRuleChange {
  const forbidden = [...repeatedUnits(changes), ...changes.flatMap((c) => forbiddenKeysInUnit(c.unit, c.value))];
  if (forbidden.length) return result(base.data, null, forbidden);
  const parsed: MergeUnit[] = [];
  const parseIssues: RuleIssue[] = [];
  for (const change of changes) {
    const res = parseChangedUnit(change);
    if ('issues' in res) parseIssues.push(...res.issues);
    else parsed.push({ unit: change.unit, value: res.value });
  }
  if (single) {
    const only = changes[0]!;
    const candidate = parseIssues.length ? null : mergeRuleUnits(base.data, parsed, 'partial');
    return result(base.data, candidate, validateUnitChange(base, only.unit, only.value, APP));
  }
  const candidate = mergeRuleUnits(base.data, parsed, 'partial');
  const concerns = concernsChangedUnits(base.data, parsed);
  return result(base.data, candidate, [...parseIssues, ...validateRuleSet({ catalog: base.catalog, data: candidate }, APP).filter(concerns)]);
}

export function prepareRuleChange(base: StandardRuleSet, change: RuleChange, opts: PrepareOptions = {}): PreparedRuleChange {
  switch (change.kind) {
    case 'file':
      return prepareFile(base, change.text, change.fileName, opts.schema ?? DEFAULT_RULE_SCHEMA);
    case 'unit':
      return prepareUnits(base, [{ unit: change.unit, value: change.value }], true);
    case 'units':
      return prepareUnits(base, change.units, false);
  }
}
