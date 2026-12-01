import fs from 'node:fs/promises';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';
import { LEGACY_RULE_COPIES, type LegacyRuleCopyKey } from '@/lib/rules/legacy/legacy-rule-copies';
import {
  loadLegacyBundlePrices,
  loadLegacyCollectionChildren,
  loadLegacyDescriptionRules,
  loadLegacyNamingRules,
  loadLegacyOdooColumnsFile,
  loadLegacyRecipientAliases,
  loadLegacyRetailPrices,
  loadLegacySeasons,
  loadLegacySettings,
} from '@/lib/rules/legacy/load-legacy-rule-files';
import { RuleFileError } from '@/lib/rules/load-rule-file';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';

export interface RuleFileView {
  key: LegacyRuleCopyKey;
  path: string;
  /** Local ISO timestamp of the last edit; null when the file cannot be read. */
  modified: string | null;
  /** The YAML exactly as on disk (comments are part of the rule documentation). Null when unreadable. */
  text: string | null;
  /** `<file>: <key path>: <message>` lines when the copy itself does not load (the import then fails); empty when valid. */
  errors: string[];
}

const LOADERS: Record<LegacyRuleCopyKey, (file: string) => unknown> = {
  retailPrices: loadLegacyRetailPrices,
  bundlePrices: loadLegacyBundlePrices,
  namingRules: loadLegacyNamingRules,
  descriptionRules: loadLegacyDescriptionRules,
  settings: loadLegacySettings,
  recipientAliases: loadLegacyRecipientAliases,
  odooColumns: loadLegacyOdooColumnsFile,
  seasons: loadLegacySeasons,
  collectionChildren: loadLegacyCollectionChildren,
};

const localIso = (d: Date): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

/** The copy's own problems (what the importer would refuse), as display lines. */
function copyErrors(key: LegacyRuleCopyKey, rel: string): string[] {
  try {
    LOADERS[key](rel);
    return [];
  } catch (error) {
    if (error instanceof RuleFileError) return error.lines;
    throw error;
  }
}

async function readFileView(key: LegacyRuleCopyKey): Promise<RuleFileView> {
  const rel = LEGACY_RULE_COPIES[key];
  try {
    const file = path.join(getProjectRoot(), rel);
    const [text, stat] = await Promise.all([fs.readFile(file, 'utf8'), fs.stat(file)]);
    return { key, path: rel, modified: localIso(stat.mtime), text, errors: copyErrors(key, file) };
  } catch (error) {
    return { key, path: rel, modified: null, text: null, errors: [`${rel}: ${error instanceof Error ? error.message : 'cannot be read'}`] };
  }
}

/**
 * The "Python source" of the rules (until the cutover): the 9 byte copies of the Python tool's YAML that the importer
 * reads into the database, read only, with their text, last edit and whether each one loads. The app checks with the
 * rules in its database (loadAllRules); a copy that does not load stops the next import (RULES_STALE). Editing rules
 * is outside this app (phase plan).
 */
export async function loadRulesView(): Promise<Loaded<RuleFileView[]>> {
  return guarded(async () => {
    const keys = Object.keys(LEGACY_RULE_COPIES) as LegacyRuleCopyKey[];
    return ok(await Promise.all(keys.map((k) => readFileView(k))));
  });
}
