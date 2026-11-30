// Typed loaders for every rule / config file, and the bundles the checkers take (Python
// `checks/runner.py` load_price_rules / load_name_rules, `holidays.py` load_config). Paths are relative to the
// project root; files are cached by mtime (see load-rule-file.ts).

import { loadRuleFile } from './load-rule-file';
import { DescriptionRulesFile, type DescriptionRules } from './schemas-description';
import { NamingRulesFile, RecipientAliasesFile } from './schemas-naming';
import type { NamingRulesFile as NamingRules, RecipientAliasesFile as RecipientAliases } from './schemas-naming';
import { BundlePricesFile, RetailPricesFile } from './schemas-price';
import type { BundlePricesFile as BundleRules, RetailRules, TitleEdgeCase } from './schemas-price';
import {
  CollectionChildrenFile,
  OdooColumnsFile,
  SeasonsFile,
  SettingsFile,
  type CollectionChildrenFile as CollectionChildren,
  type SeasonsFile as SeasonsConfig,
  type SettingsFile as Settings,
} from './schemas-config';

export const RULE_FILES = {
  retailPrices: 'rules/retail_prices.yaml',
  bundlePrices: 'rules/bundle_prices.yaml',
  namingRules: 'rules/naming_rules.yaml',
  descriptionRules: 'rules/description_rules.yaml',
  settings: 'config/settings.yaml',
  recipientAliases: 'config/recipient_aliases.yaml',
  odooColumns: 'config/odoo_columns.yaml',
  seasons: 'config/seasons.yaml',
  collectionChildren: 'config/collection_children.yaml',
} as const;

export const loadRetailPricesFile = () => loadRuleFile(RULE_FILES.retailPrices, RetailPricesFile);
export const loadBundlePrices = (): BundleRules => loadRuleFile(RULE_FILES.bundlePrices, BundlePricesFile);
export const loadNamingRules = (): NamingRules => loadRuleFile(RULE_FILES.namingRules, NamingRulesFile);
export const loadRecipientAliases = (): RecipientAliases => loadRuleFile(RULE_FILES.recipientAliases, RecipientAliasesFile);
export const loadDescriptionRules = (): DescriptionRules => loadRuleFile(RULE_FILES.descriptionRules, DescriptionRulesFile);
export const loadSettings = (): Settings => loadRuleFile(RULE_FILES.settings, SettingsFile);
/** logical field -> Odoo export column (`odoo_columns.yaml` `columns`). */
export const loadOdooColumns = (): Record<string, string> => loadRuleFile(RULE_FILES.odooColumns, OdooColumnsFile).columns;
/** `holidays.load_config()`: config/seasons.yaml. */
export const loadSeasonsConfig = (): SeasonsConfig => loadRuleFile(RULE_FILES.seasons, SeasonsFile);
/** Manual bubble lists; `file` lets tests point at their own YAML (Python monkeypatches CHILDREN_FILE). */
export const loadCollectionChildren = (file: string = RULE_FILES.collectionChildren): CollectionChildren =>
  loadRuleFile(file, CollectionChildrenFile);

/** settings.yaml plus `title_edge_cases` from retail_prices.yaml, as runner.load_price_rules builds it. */
export type PriceSettings = Settings & { title_edge_cases: TitleEdgeCase[] };

/** `load_price_rules()` → (retail configurations, bundle rules, settings with title_edge_cases). */
export function loadPriceRules(): readonly [RetailRules, BundleRules, PriceSettings] {
  const retail = loadRetailPricesFile();
  const settings: PriceSettings = { ...loadSettings(), title_edge_cases: retail.title_edge_cases ?? [] };
  return [retail.configurations, loadBundlePrices(), settings] as const;
}

/** `load_name_rules()` → (naming rules, recipient aliases). */
export function loadNameRules(): readonly [NamingRules, RecipientAliases] {
  return [loadNamingRules(), loadRecipientAliases()] as const;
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
