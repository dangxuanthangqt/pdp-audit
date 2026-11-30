// "Data status" panel (Python `views.data_status`): catalog / Odoo / collection list age and the rule files with
// their modification time. NEW: `rules[].error` carries the loader error of an invalid rule file (loadAllRules), so
// pages show it instead of crashing; an invalid file outside the Python list is added so no error is hidden.

import fs from 'node:fs';
import path from 'node:path';
import type { AppDb } from '@/lib/db/client';
import { getProjectRoot } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { pyFormatFixed } from '@/lib/py-compat/py-number-format';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { getMeta } from '@/lib/scan/meta';
import { comparePyStr } from '@/lib/py-compat/sorting';
import type { DataStatus } from './types';

/** Naive local ISO text → milliseconds on a zone-free clock (both sides of a difference use the same zone). */
function naiveMs(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?$/.exec(iso);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = '0', f = '0'] = m;
  return Date.UTC(+y!, +mo! - 1, +d!, +h!, +mi!, +s, Math.floor(+f.padEnd(6, '0') / 1000));
}

/** `catalog_age`: "<n> h" under 48 hours, else "<n> days" (Python `:.0f`, half-even). */
export function catalogAge(refreshedAt: string | null, now: string = nowIso()): string | null {
  if (!refreshedAt) return null;
  const a = naiveMs(refreshedAt);
  const b = naiveMs(now);
  if (a === null || b === null) return null;
  const hours = (b - a) / 3_600_000;
  return hours < 48 ? `${pyFormatFixed(hours, 0)} h` : `${pyFormatFixed(hours / 24, 0)} days`;
}

/** A rule file path as the lists key it: "/" separators whatever the OS wrote (RuleFileError.file uses "\\" on Windows). */
export const ruleFileKey = (file: string): string => file.replaceAll('\\', '/');

/** Rule files in Python's list: rules/*.yaml (sorted), then config/settings.yaml and config/recipient_aliases.yaml. */
function ruleFiles(root: string): string[] {
  const dir = path.join(root, 'rules');
  const yaml = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort(comparePyStr).map((f) => `rules/${f}`) : [];
  return [...yaml, 'config/settings.yaml', 'config/recipient_aliases.yaml'];
}

/** The `rules` part: name, modified (local, minutes) and the error lines of an invalid file. */
export function ruleStatus(rulesResult: LoadRulesResult = loadAllRules(), root: string = getProjectRoot()): DataStatus['rules'] {
  const errors = new Map<string, string>();
  if (!rulesResult.ok) for (const e of rulesResult.errors) errors.set(ruleFileKey(e.file), e.lines.join('\n'));
  const out: DataStatus['rules'] = [];
  const listed = ruleFiles(root);
  for (const rel of [...listed, ...[...errors.keys()].filter((f) => !listed.includes(f))]) {
    const abs = path.join(root, rel);
    const error = errors.get(rel);
    if (!fs.existsSync(abs) && !error) continue;
    const modified = fs.existsSync(abs) ? nowIso(fs.statSync(abs).mtime).slice(0, 16) : '';
    out.push(error ? { name: path.basename(rel), modified, error } : { name: path.basename(rel), modified });
  }
  return out;
}

/** `data_status(conn)`. */
export function dataStatus(db: Pick<AppDb, 'select'>, rulesResult?: LoadRulesResult): DataStatus {
  const cat = getMeta(db, 'catalog_refreshed_at');
  return {
    catalog_refreshed_at: cat, catalog_age: catalogAge(cat), catalog_count: getMeta(db, 'catalog_count'),
    odoo_source: getMeta(db, 'odoo_source'), odoo_source_date: getMeta(db, 'odoo_source_date'),
    collections_refreshed_at: getMeta(db, 'collections_refreshed_at'), rules: ruleStatus(rulesResult),
  };
}
