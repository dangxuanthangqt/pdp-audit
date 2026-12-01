// The importer's input: the 9 byte copies of the Python tool's YAML (rules/*.yaml, config/*.yaml, sha256-pinned in
// tests/unit/rules/copied-files-sha256.json), read with the SAME loaders the app used until now (rule-sets.ts), so a
// copy means exactly what it meant to the old app. The raw text of retail_prices.yaml and naming_rules.yaml is kept too:
// their YAML anchors carry meaning the loaded values lose (pattern sets, the shared Advent prices).

import fs from 'node:fs';
import path from 'node:path';
import { loadRuleFile, RuleFileError } from '../load-rule-file';
import type { RuleIssue } from '../rule-issue';
import {
  loadBundlePrices,
  loadCollectionChildren,
  loadDescriptionRules,
  loadNamingRules,
  loadRecipientAliases,
  loadRetailPricesFile,
  loadSeasonsConfig,
  loadSettings,
  RULE_FILES,
  type BundleRules,
  type CollectionChildren,
  type DescriptionRules,
  type NamingRules,
  type RecipientAliases,
  type SeasonsConfig,
  type Settings,
} from '../rule-sets';
import { OdooColumnsFile } from '../schemas-config';
import type { RetailPricesFile } from '../schemas-price';
import { importError, PYTHON_COPY_INVALID } from './import-issues';

/** Hand-written importer input (groups, not-sold prices, decisions copied from Python comments). */
export const ANNOTATIONS_FILE = 'rules-sync/annotations.yaml';

/** The 9 copies, project-relative, in RULE_FILES order. */
export const PYTHON_COPY_FILES: readonly string[] = Object.values(RULE_FILES);

/** Where a copy comes from in the Python tool: `rules/x.yaml` ← `data/rules/x.yaml`, `config/x.yaml` ← `config/x.yaml`. */
export const pythonOriginalPath = (copy: string): string => (copy.startsWith('rules/') ? `data/${copy}` : copy);

export interface PythonCopies {
  retail: RetailPricesFile;
  bundle: BundleRules;
  naming: NamingRules;
  description: DescriptionRules;
  settings: Settings;
  recipients: RecipientAliases;
  /** The whole file: `columns` and the prose `resolution` (the old app read only `columns`). */
  odooColumns: OdooColumnsFile;
  seasons: SeasonsConfig;
  collectionChildren: CollectionChildren;
  retailText: string;
  namingText: string;
}

type Loaders = { [K in Exclude<keyof PythonCopies, 'retailText' | 'namingText'>]: (file: string) => PythonCopies[K] };

const LOADERS: Loaders = {
  retail: loadRetailPricesFile,
  bundle: loadBundlePrices,
  naming: loadNamingRules,
  description: loadDescriptionRules,
  settings: loadSettings,
  recipients: loadRecipientAliases,
  odooColumns: (file) => loadRuleFile(file, OdooColumnsFile),
  seasons: loadSeasonsConfig,
  collectionChildren: loadCollectionChildren,
};

const FILE_OF: { [K in keyof Loaders]: string } = {
  retail: RULE_FILES.retailPrices,
  bundle: RULE_FILES.bundlePrices,
  naming: RULE_FILES.namingRules,
  description: RULE_FILES.descriptionRules,
  settings: RULE_FILES.settings,
  recipients: RULE_FILES.recipientAliases,
  odooColumns: RULE_FILES.odooColumns,
  seasons: RULE_FILES.seasons,
  collectionChildren: RULE_FILES.collectionChildren,
};

/** Every problem of every copy at once (each copy is read on its own), or the 9 loaded copies. */
export function readPythonCopies(root: string): { copies: PythonCopies } | { issues: RuleIssue[] } {
  const issues: RuleIssue[] = [];
  const loaded: Partial<Record<keyof Loaders, unknown>> = {};
  for (const key of Object.keys(LOADERS) as (keyof Loaders)[]) {
    const rel = FILE_OF[key];
    try {
      loaded[key] = LOADERS[key](path.join(root, rel));
    } catch (err) {
      if (!(err instanceof RuleFileError)) throw err;
      for (const problem of err.problems) issues.push(importError(PYTHON_COPY_INVALID, rel, '', `${problem} (fix the Python file, then npm run rules:sync)`));
    }
  }
  if (issues.length) return { issues };
  const text = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
  return { copies: { ...(loaded as Omit<PythonCopies, 'retailText' | 'namingText'>), retailText: text(RULE_FILES.retailPrices), namingText: text(RULE_FILES.namingRules) } };
}
