// The real rules (the importer on the rule copies of this checkout) and the repo catalog, as the rule-edit tests use
// them: the model, the rule set, and the interchange file written from it (rules:export format). Fresh copies per call.

import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import type { RuleFileScope } from '@/lib/rules/rule-file/rule-file-format';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import type { StandardRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { realModel } from '../rules/rule-tables-test-db';
import { realCatalog } from '../rules/validation-base-fixture';

export interface FileEntry {
  unit: string;
  kind: string;
  schema_version: number;
  value: Record<string, unknown>;
}
export type FileJson = { format: string; format_version: number; scope: RuleFileScope; units: FileEntry[] } & Record<string, unknown>;

export const realRuleSet = (data: StandardRuleData = realModel()): StandardRuleSet => ({ catalog: realCatalog(), data });

export const realFileText = (scope: RuleFileScope = 'full'): string =>
  writeRuleFile(realModel(), { scope, rulesVersion: 42, exportedAt: '2026-12-02T09:00:00' });

export const realFileJson = (): FileJson => JSON.parse(realFileText()) as FileJson;

/** A partial file holding only `units` (entries of the real file, possibly changed). */
export const partialFile = (units: FileEntry[]): string => JSON.stringify({ ...realFileJson(), scope: 'partial', units });

export const entryOf = (file: FileJson, unit: string): FileEntry => {
  const found = file.units.find((u) => u.unit === unit);
  if (!found) throw new Error(`no unit ${unit} in the real file`);
  return structuredClone(found);
};

export { realModel, realCatalog };
