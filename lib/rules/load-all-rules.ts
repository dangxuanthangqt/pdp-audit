// Load every rule / config file at once WITHOUT throwing for a bad file, so a page can show what is wrong instead of
// crashing. Schemas stay strict on purpose (a misspelt key must not silently mean "no price"); the cost is that one
// typo breaks the loader of that file, so the app needs this error path.
//
// CONTRACT for the other phases:
//  - pages (phase 08) call `loadAllRules()`; on `ok: false` they render `ruleErrorLines(errors)` (components/shell/
//    rule-errors-panel.tsx) and fill `DataStatus.rules[].error` (lib/views/types.ts);
//  - scan / check jobs (phases 05 and 06) MUST refuse to run while the rules are invalid: enqueueing and the worker
//    both call `loadAllRules()` and fail the job with `ruleErrorLines(...)` instead of checking against stale or no rules.

import { RuleFileError } from './load-rule-file';
import {
  loadBundlePrices,
  loadCollectionChildren,
  loadDescriptionRules,
  loadNamingRules,
  loadOdooColumns,
  loadRecipientAliases,
  loadRetailPricesFile,
  loadSeasonsConfig,
  loadSettings,
  RULE_FILES,
} from './rule-sets';

export interface RuleSet {
  retailPrices: ReturnType<typeof loadRetailPricesFile>;
  bundlePrices: ReturnType<typeof loadBundlePrices>;
  namingRules: ReturnType<typeof loadNamingRules>;
  recipientAliases: ReturnType<typeof loadRecipientAliases>;
  descriptionRules: ReturnType<typeof loadDescriptionRules>;
  settings: ReturnType<typeof loadSettings>;
  odooColumns: ReturnType<typeof loadOdooColumns>;
  seasons: ReturnType<typeof loadSeasonsConfig>;
  collectionChildren: ReturnType<typeof loadCollectionChildren>;
}

export type LoadRulesResult = { ok: true; rules: RuleSet } | { ok: false; errors: RuleFileError[] };

/** Paths of the rule files (project-relative or absolute); tests point single entries at their own YAML. */
export type RuleFilePaths = { [K in keyof RuleSet]: string };

const DEFAULT_PATHS: RuleFilePaths = {
  retailPrices: RULE_FILES.retailPrices,
  bundlePrices: RULE_FILES.bundlePrices,
  namingRules: RULE_FILES.namingRules,
  recipientAliases: RULE_FILES.recipientAliases,
  descriptionRules: RULE_FILES.descriptionRules,
  settings: RULE_FILES.settings,
  odooColumns: RULE_FILES.odooColumns,
  seasons: RULE_FILES.seasons,
  collectionChildren: RULE_FILES.collectionChildren,
};

/** Loads all nine files. Only RuleFileError (bad YAML / schema / unreadable file) is collected; any other error is a bug and propagates. */
export function loadAllRules(overrides: Partial<RuleFilePaths> = {}): LoadRulesResult {
  const p = { ...DEFAULT_PATHS, ...overrides };
  const loaders: { [K in keyof RuleSet]: () => RuleSet[K] } = {
    retailPrices: () => loadRetailPricesFile(p.retailPrices),
    bundlePrices: () => loadBundlePrices(p.bundlePrices),
    namingRules: () => loadNamingRules(p.namingRules),
    recipientAliases: () => loadRecipientAliases(p.recipientAliases),
    descriptionRules: () => loadDescriptionRules(p.descriptionRules),
    settings: () => loadSettings(p.settings),
    odooColumns: () => loadOdooColumns(p.odooColumns),
    seasons: () => loadSeasonsConfig(p.seasons),
    collectionChildren: () => loadCollectionChildren(p.collectionChildren),
  };
  const rules: Partial<RuleSet> = {};
  const errors: RuleFileError[] = [];
  for (const key of Object.keys(loaders) as (keyof RuleSet)[]) {
    try {
      (rules as Record<string, unknown>)[key] = loaders[key]();
    } catch (err) {
      if (!(err instanceof RuleFileError)) throw err;
      errors.push(err);
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, rules: rules as RuleSet };
}

/** Flat list of `<file>: <key path>: <message>` lines for all failed files. */
export const ruleErrorLines = (errors: readonly RuleFileError[]): string[] => errors.flatMap((e) => e.lines);
