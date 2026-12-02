// One reading of the rules (a rule source snapshot) + the repo catalog → what the app runs on: the 9 old-format objects
// the checkers take, each on its own (`files`), and every issue with the severity table applied. Pure: the caller reads
// the source, the catalog and the import status; load-all-rules.ts caches the compiled part per (source, rules version).
//
// Every unit complete: validateRuleSet (phase 05: the compiler's refusals, the cross-unit checks, the catalog
// references) gives the issues. Some unit missing or unreadable: the checks are blocked by the source's own issue, and
// only what each data-loading unit needs on its own is checked (its compiler and validator): the Odoo load, the season
// pages and the catalog job keep working on their unit (UNITS_BY_JOB). Catalog problems never block: they are kept
// apart in `catalogIssues`, for display only.

import type { CatalogReadResult } from './sources/yaml/read-catalog-yaml';
import { deepFreeze } from './deep-freeze';
import { raiseDecisionsChangedSinceCutover } from './history/decisions-changed-since-cutover';
import type { LoadRulesResult, RuleSet } from './load-all-rules';
import { sharedUnitKey, type RuleIssue } from './rule-issue';
import type { RuleSourceSnapshot } from './sources/rule-source';
import {
  compileCollectionChildrenFile,
  compileOdooColumnsFile,
  compileRecipientAliasesFile,
  compileSeasonsFile,
  compileSettingsFile,
} from './standard/compile-description-and-shared';
import type { CompileResult } from './standard/compile-legacy-file-result';
import { compileProductTypeFiles } from './standard/compile-standard-rules';
import { isBlockingIssue, withSeverity } from './standard/issue-severity';
import type { SharedParams, SharedUnitName } from './standard/schemas-shared';
import { validateRuleSet } from './standard/validate-standard-rules';
import { validateCollectionChildren, validateOdooColumns, validateSeasons } from './standard/validate-shared-units';
import { validateWordListsAndDecisions } from './standard/validate-word-lists-and-decisions';

type SharedFile = 'recipientAliases' | 'settings' | 'odooColumns' | 'seasons' | 'collectionChildren';

/** Old file built from one shared unit, its compiler and (for the data-loading units) its own validator. */
const SHARED_FILES: readonly (readonly [SharedFile, SharedUnitName, (v: never) => CompileResult<unknown>, ((v: never) => RuleIssue[])?])[] = [
  ['recipientAliases', 'recipients', compileRecipientAliasesFile],
  ['settings', 'thresholds', compileSettingsFile],
  ['odooColumns', 'odoo-columns', compileOdooColumnsFile, validateOdooColumns],
  ['seasons', 'seasons', compileSeasonsFile, validateSeasons],
  ['collectionChildren', 'collection-children', compileCollectionChildrenFile, validateCollectionChildren],
];

export const RULE_SET_FILES: readonly (keyof RuleSet)[] = [
  'retailPrices', 'bundlePrices', 'namingRules', 'recipientAliases', 'descriptionRules', 'settings', 'odooColumns', 'seasons', 'collectionChildren',
];

export interface CompiledRules {
  /** Each old file that compiled, whatever blocks elsewhere. Deep-frozen. */
  readonly files: Readonly<Partial<RuleSet>>;
  /** The source's issues, then the checks', severity applied (no import block, no catalog issue). */
  readonly issues: readonly RuleIssue[];
}

/** The checks one unit gets on its own when the whole set cannot be validated. */
function ownUnitIssues(name: SharedUnitName, value: unknown, compiled: CompileResult<unknown>, validate?: (v: never) => RuleIssue[]): RuleIssue[] {
  return [
    ...('issues' in compiled ? compiled.issues : []),
    ...(validate ? validate(value as never) : []),
    ...validateWordListsAndDecisions(sharedUnitKey(name), value as Record<string, unknown>),
  ];
}

export function compileRuleSnapshot(snap: RuleSourceSnapshot, catalog: CatalogReadResult): CompiledRules {
  const files: Partial<Record<keyof RuleSet, unknown>> = {};
  const checks: RuleIssue[] = [];
  const shared: Partial<SharedParams> = snap.units.shared;
  for (const [file, name, compile, validate] of SHARED_FILES) {
    const value = shared[name];
    if (value === undefined) continue;
    const compiled = compile(value as never);
    if ('value' in compiled) files[file] = compiled.value;
    if (!snap.data) checks.push(...ownUnitIssues(name, value, compiled, validate));
  }
  if (snap.data) {
    const pt = compileProductTypeFiles(snap.data.productTypes, snap.data.shared);
    if ('value' in pt) Object.assign(files, pt.value);
    checks.push(...validateRuleSet({ catalog: catalog.rules, data: snap.data }));
  }
  const checked = raiseDecisionsChangedSinceCutover(checks.map((i) => withSeverity(i)), snap.appChangesSinceCutover ?? []);
  return deepFreeze({ files: files as Partial<RuleSet>, issues: [...snap.issues, ...checked] });
}

/** The result of loadAllRules: `extra` (the import block) first, then the compiled issues. */
export function assembleLoadedRules(compiled: CompiledRules, snap: RuleSourceSnapshot, catalog: CatalogReadResult, extra: readonly RuleIssue[]): LoadRulesResult {
  const issues = [...extra, ...compiled.issues];
  const errors = issues.filter(isBlockingIssue);
  const { files } = compiled;
  const ok = errors.length === 0 && RULE_SET_FILES.every((f) => files[f] !== undefined);
  const common = {
    files,
    issues,
    errors,
    version: snap.version,
    model: { catalog: catalog.rules, units: snap.units, origins: snap.origins },
    catalogIssues: catalog.issues,
  };
  return deepFreeze(ok ? { ...common, ok: true, rules: files as RuleSet } : { ...common, ok: false });
}
