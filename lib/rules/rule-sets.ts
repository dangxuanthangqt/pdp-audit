// What the app reads its rules through: accessors without a parameter, each taking its part of the current rules
// (loadAllRules: the database, cached per rules version; deep-frozen, the same object while nothing changed), and the
// bundles the checkers take (Python `checks/runner.py` load_price_rules / load_name_rules, `holidays.py` load_config).
//
// A part needed by the checks (prices, names, descriptions, thresholds, recipients) is there only while the whole rule
// set is valid. The 3 data-loading parts are read on their own unit (UNITS_BY_JOB): the Odoo column table
// (`shared/odoo-columns`, the Odoo load), the seasons (`shared/seasons`, season pages and the holiday job) and the manual
// bubble lists (`shared/collection-children`, the catalog job), like each file was on its own before. A part that is
// missing or blocked throws RuleUnitError naming the unit and the field. The old file loaders (a path each) are
// lib/rules/legacy/load-legacy-rule-files.ts, for the importer and the read-only "Python source" view only.

import { loadAllRules, ruleFileResult, type LoadRulesResult, type RuleSet } from './load-all-rules';
import { RuleUnitError } from './rule-unit-error';
import type { DescriptionRules } from './schemas-description';
import type { NamingRulesFile as NamingRules, RecipientAliasesFile as RecipientAliases } from './schemas-naming';
import type { BundlePricesFile as BundleRules, RetailPricesFile, RetailRules, TitleEdgeCase } from './schemas-price';
import type { CollectionChildrenFile as CollectionChildren, SeasonsFile as SeasonsConfig, SettingsFile as Settings } from './schemas-config';
import type { RulesJob } from './standard/issue-severity';

function part<K extends keyof RuleSet>(file: K, job: RulesJob, loaded: LoadRulesResult = loadAllRules()): RuleSet[K] {
  const res = ruleFileResult(loaded, file, job);
  if ('issues' in res) throw new RuleUnitError(res.issues);
  return res.value;
}

export const loadRetailPricesFile = (): RetailPricesFile => part('retailPrices', 'checks');
export const loadBundlePrices = (): BundleRules => part('bundlePrices', 'checks');
export const loadNamingRules = (): NamingRules => part('namingRules', 'checks');
export const loadRecipientAliases = (): RecipientAliases => part('recipientAliases', 'checks');
export const loadDescriptionRules = (): DescriptionRules => part('descriptionRules', 'checks');
export const loadSettings = (): Settings => part('settings', 'checks');
/** logical field -> Odoo export column (unit `shared/odoo-columns`). */
export const loadOdooColumns = (): Record<string, string> => part('odooColumns', 'odoo-load');
/** `holidays.load_config()` (unit `shared/seasons`). */
export const loadSeasonsConfig = (): SeasonsConfig => part('seasons', 'seasons');
/** The manual bubble lists (unit `shared/collection-children`). */
export const loadCollectionChildren = (): CollectionChildren => part('collectionChildren', 'catalog');

/** settings.yaml plus `title_edge_cases` from retail_prices.yaml, as runner.load_price_rules builds it. */
export type PriceSettings = Settings & { title_edge_cases: TitleEdgeCase[] };

/** `load_price_rules()` of one rule set → (retail configurations, bundle rules, settings with title_edge_cases). */
export function priceRulesOf(rules: RuleSet): readonly [RetailRules, BundleRules, PriceSettings] {
  const settings: PriceSettings = { ...rules.settings, title_edge_cases: rules.retailPrices.title_edge_cases ?? [] };
  return [rules.retailPrices.configurations, rules.bundlePrices, settings] as const;
}

/** The valid rule set, or RuleUnitError with every blocking issue. */
export function validRuleSet(loaded: LoadRulesResult = loadAllRules()): RuleSet {
  if (!loaded.ok) throw new RuleUnitError(loaded.errors);
  return loaded.rules;
}

/** `load_price_rules()`. */
export const loadPriceRules = (): readonly [RetailRules, BundleRules, PriceSettings] => priceRulesOf(validRuleSet());

/** `load_name_rules()` → (naming rules, recipient aliases), from one reading. */
export function loadNameRules(): readonly [NamingRules, RecipientAliases] {
  const rules = validRuleSet();
  return [rules.namingRules, rules.recipientAliases] as const;
}

export type {
  BundleRules,
  CollectionChildren,
  DescriptionRules,
  NamingRules,
  RecipientAliases,
  RetailRules,
  SeasonsConfig,
  Settings,
};
