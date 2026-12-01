// The loaders of the old rule files, each reading the YAML file it is given (load-rule-file.ts: parsed like ruamel.yaml,
// checked with the old schema, deep-frozen, cached by file stat). Until the cutover only the importer
// (lib/rules/import/read-python-copies.ts), the equivalence gate and the "Python source" view read files this way; the
// app reads its rules from the database through the accessors of rule-sets.ts.

import { loadRuleFile } from '../load-rule-file';
import type { BundleRules, CollectionChildren, DescriptionRules, NamingRules, RecipientAliases, SeasonsConfig, Settings } from '../rule-sets';
import { CollectionChildrenFile, OdooColumnsFile, SeasonsFile, SettingsFile } from '../schemas-config';
import { DescriptionRulesFile } from '../schemas-description';
import { NamingRulesFile, RecipientAliasesFile } from '../schemas-naming';
import { BundlePricesFile, RetailPricesFile } from '../schemas-price';

export const loadLegacyRetailPrices = (file: string): RetailPricesFile => loadRuleFile(file, RetailPricesFile);
export const loadLegacyBundlePrices = (file: string): BundleRules => loadRuleFile(file, BundlePricesFile);
export const loadLegacyNamingRules = (file: string): NamingRules => loadRuleFile(file, NamingRulesFile);
export const loadLegacyRecipientAliases = (file: string): RecipientAliases => loadRuleFile(file, RecipientAliasesFile);
export const loadLegacyDescriptionRules = (file: string): DescriptionRules => loadRuleFile(file, DescriptionRulesFile);
export const loadLegacySettings = (file: string): Settings => loadRuleFile(file, SettingsFile);
/** The whole file: `columns` and the prose `resolution` (the checks only ever read `columns`). */
export const loadLegacyOdooColumnsFile = (file: string): OdooColumnsFile => loadRuleFile(file, OdooColumnsFile);
export const loadLegacySeasons = (file: string): SeasonsConfig => loadRuleFile(file, SeasonsFile);
export const loadLegacyCollectionChildren = (file: string): CollectionChildren => loadRuleFile(file, CollectionChildrenFile);
