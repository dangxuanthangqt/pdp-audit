import fs from 'node:fs/promises';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';
import { loadAllRules, ruleErrorLines } from '@/lib/rules/load-all-rules';
import { RULE_FILES } from '@/lib/rules/rule-sets';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';

export interface RuleFileView {
  key: keyof typeof RULE_FILES;
  path: string;
  /** Local ISO timestamp of the last edit; null when the file cannot be read. */
  modified: string | null;
  /** The YAML exactly as on disk (comments are part of the rule documentation). Null when unreadable. */
  text: string | null;
  /** `<file>: <key path>: <message>` lines for this file; empty when valid. */
  errors: string[];
}

const localIso = (d: Date): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

async function readFileView(key: keyof typeof RULE_FILES, errors: readonly string[]): Promise<RuleFileView> {
  const rel = RULE_FILES[key];
  const own = errors.filter((line) => line.startsWith(`${rel}:`));
  try {
    const file = path.join(getProjectRoot(), rel);
    const [text, stat] = await Promise.all([fs.readFile(file, 'utf8'), fs.stat(file)]);
    return { key, path: rel, modified: localIso(stat.mtime), text, errors: own };
  } catch (error) {
    return { key, path: rel, modified: null, text: null, errors: own.length ? own : [`${rel}: ${error instanceof Error ? error.message : 'cannot be read'}`] };
  }
}

/**
 * Every rule and config file, read only: its text, last edit and whether it passes the strict schema. A bad file is shown with
 * its errors instead of crashing (loadAllRules never throws for one). Editing rules is outside this app (phase plan).
 */
export async function loadRulesView(): Promise<Loaded<RuleFileView[]>> {
  return guarded(async () => {
    const result = loadAllRules();
    const errors = result.ok ? [] : ruleErrorLines(result.errors);
    const keys = Object.keys(RULE_FILES) as (keyof typeof RULE_FILES)[];
    return ok(await Promise.all(keys.map((k) => readFileView(k, errors))));
  });
}
