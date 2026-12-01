// The rules the app runs on, from ONE reading of a rule source (default: the app database, app-rule-source.ts; under
// Vitest the test source of tests/helpers/use-imported-rule-source.ts) joined with the repo catalog, validated (phase 05)
// and compiled to the 9 old-format objects the checkers take. Never throws for a rule problem: it is returned.
//
// CONTRACT for the other phases:
//  - `ok` = no blocking issue anywhere and every file compiled: the checking jobs (scan, check, season) need it
//    (enqueue and the worker both refuse with `ruleErrorLines(errors)`); pages render those lines, never throw them;
//  - a job or page needing one unit reads it with `ruleFileResult(loaded, file, job)` (rule-sets.ts accessors): the
//    Odoo load, the season pages / holiday job and the catalog job are blocked only by their own unit (UNITS_BY_JOB),
//    not by another unit or by RULES_STALE, and use the last good value in the database;
//  - one cache per process for the default source, keyed by (source id, rules version read in the same transaction as
//    the data): same key → the very same frozen objects; the web and the worker see each other's writes through the
//    version (WAL). An explicit `source` or `catalogDir` never uses that cache.

import type { CatalogRule } from './catalog/catalog-schema';
import { rulesImportIssue, appRuleSource } from './app-rule-source';
import { assembleLoadedRules, compileRuleSnapshot, type CompiledRules } from './build-loaded-rules';
import { WHOLE_RULES_UNIT, type RuleIssue } from './rule-issue';
import { ruleErrorLines } from './rule-unit-error';
import type { CollectionChildren, DescriptionRules, NamingRules, RecipientAliases, SeasonsConfig, Settings, BundleRules } from './rule-sets';
import type { RetailPricesFile } from './schemas-price';
import { getDefaultRuleSource } from './sources/default-rule-source';
import type { ParsedRuleUnits, RuleOrigins, RuleSource, RuleSourceSnapshot } from './sources/rule-source';
import { readCatalogYaml } from './sources/yaml/read-catalog-yaml';
import { blocksJob, isBlockingIssue, type RulesJob } from './standard/issue-severity';

export { ruleErrorLines };

/** The 9 objects the old loaders returned, one per old rule file: what the checkers take (the compiler's output). */
export interface RuleSet {
  retailPrices: RetailPricesFile;
  bundlePrices: BundleRules;
  namingRules: NamingRules;
  recipientAliases: RecipientAliases;
  descriptionRules: DescriptionRules;
  settings: Settings;
  /** logical field → Odoo export column. */
  odooColumns: Record<string, string>;
  seasons: SeasonsConfig;
  collectionChildren: CollectionChildren;
}

/** The model behind the result (the rules page, phase 07). */
export interface LoadedRuleModel {
  readonly catalog: readonly CatalogRule[];
  readonly units: ParsedRuleUnits;
  readonly origins: RuleOrigins;
}

interface LoadedRulesCommon {
  /** Each file that compiled, even while another unit blocks the checks. */
  readonly files: Readonly<Partial<RuleSet>>;
  /** Every issue (blocking, warning, info) with its unit and path; the import block (RULES_STALE, …) first. */
  readonly issues: readonly RuleIssue[];
  /** The blocking issues: what stops the checking jobs. Display them with `ruleErrorLines`. */
  readonly errors: readonly RuleIssue[];
  /** Rules version of this reading. */
  readonly version: string;
  readonly model: LoadedRuleModel;
  /** Problems of the repo catalog: shown, never blocking. */
  readonly catalogIssues: readonly RuleIssue[];
}

export type LoadRulesResult = (LoadedRulesCommon & { readonly ok: true; readonly rules: RuleSet }) | (LoadedRulesCommon & { readonly ok: false; readonly rules?: undefined });

export interface LoadAllRulesOptions {
  /** A rule source instead of the default one (no process cache). */
  source?: RuleSource;
  /** Folder of the rule catalog (default rules/catalog of the project; no process cache when given). */
  catalogDir?: string;
}

interface CacheEntry {
  readonly version: string;
  readonly snap: RuleSourceSnapshot;
  readonly compiled: CompiledRules;
  readonly catalog: ReturnType<typeof readCatalogYaml>;
  extra: RuleIssue | null;
  result: LoadRulesResult;
}

const cache = new Map<string, CacheEntry>();

function checkedSource(source: unknown): RuleSource {
  const s = source as Partial<RuleSource> | null;
  if (s === null || typeof s !== 'object' || typeof s.load !== 'function' || typeof s.signature !== 'function' || typeof s.id !== 'string') {
    throw new TypeError('loadAllRules: `source` must be a rule source (lib/rules/sources/rule-source.ts)');
  }
  return s as RuleSource;
}

function build(source: RuleSource, catalogDir: string | undefined, extra: RuleIssue | null): CacheEntry {
  const snap = source.load();
  const catalog = readCatalogYaml(catalogDir);
  const compiled = compileRuleSnapshot(snap, catalog);
  const result = assembleLoadedRules(compiled, snap, catalog, extra ? [extra] : []);
  return { version: snap.version, snap, compiled, catalog, extra, result };
}

export function loadAllRules(opts: LoadAllRulesOptions = {}): LoadRulesResult {
  if (opts.source !== undefined || opts.catalogDir !== undefined) {
    // Explicit options: no process cache and no import block (RULES_STALE, …): only what this source holds.
    const source = opts.source === undefined ? getDefaultRuleSource(appRuleSource) : checkedSource(opts.source);
    return build(source, opts.catalogDir, null).result;
  }
  const source = getDefaultRuleSource(appRuleSource);
  const extra = rulesImportIssue();
  const hit = cache.get(source.id);
  if (hit && hit.version === source.signature()) {
    if (hit.extra !== extra) {
      hit.extra = extra;
      hit.result = assembleLoadedRules(hit.compiled, hit.snap, hit.catalog, extra ? [extra] : []);
    }
    return hit.result;
  }
  const entry = build(source, undefined, extra);
  cache.set(source.id, entry);
  return entry.result;
}

/** Forget the process cache (tests). */
export function clearRulesCache(): void {
  cache.clear();
}

export type RuleFileResult<K extends keyof RuleSet> = { value: RuleSet[K] } | { issues: RuleIssue[] };

/** One old file for `job` (UNITS_BY_JOB): its value unless an issue of the job's units blocks it, else why not. */
export function ruleFileResult<K extends keyof RuleSet>(loaded: LoadRulesResult, file: K, job: RulesJob): RuleFileResult<K> {
  const blocking = loaded.issues.filter((i) => blocksJob(i, job));
  if (blocking.length) return { issues: blocking };
  const value = loaded.files[file];
  if (value !== undefined) return { value: value as RuleSet[K] };
  // The unit is not there to read (empty tables, a row that does not parse): the issues of the whole rules say why.
  const why = loaded.issues.filter((i) => i.unit === WHOLE_RULES_UNIT && isBlockingIssue(i));
  return { issues: why.length ? why : [...loaded.errors] };
}
