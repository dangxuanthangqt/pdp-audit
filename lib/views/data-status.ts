// "Data status" panel (Python `views.data_status`): catalog / Odoo / collection list age, and the rules. DEVIATION 16
// (docs/decisions/python-deviations.md): Python lists its rule files with their modification time; the app runs on the
// rules in its database, so `rules` is ONE row "Quy tắc (CSDL)" with the rules version, the time of the last change set
// and, while the rules block the checks, the error lines (loadAllRules: `<unit> › <path>: <message>`). A second row,
// without an error, says that PDP_COLLECTION_CHILDREN_FILE is still set but does nothing any more.

import { desc } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { ruleChangeSets } from '@/lib/db/schema/rules';
import { nowIso } from '@/lib/db/time';
import { pyFormatFixed } from '@/lib/py-compat/py-number-format';
import { loadAllRules, ruleErrorLines, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { retiredChildrenEnvNotice } from '@/lib/rules/retired-children-env';
import { getMeta } from '@/lib/scan/meta';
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

/** Name of the rules row of DataStatus (the version follows it). */
export const RULES_STATUS_NAME = 'Quy tắc (CSDL)';

export interface LastRuleChange {
  id: number;
  at: string;
  actor: string;
  source: string;
  reason: string | null;
}

/** The latest change set of the rules, or null when the tables were never written. */
export function lastRuleChange(db: Pick<AppDb, 'select'>): LastRuleChange | null {
  const row = db.select({ id: ruleChangeSets.id, at: ruleChangeSets.at, actor: ruleChangeSets.actor, source: ruleChangeSets.source, reason: ruleChangeSets.reason })
    .from(ruleChangeSets).orderBy(desc(ruleChangeSets.id)).limit(1).get();
  return row ?? null;
}

/** The `rules` part: the rules row (version, last change in local minutes, error lines), then the retired-variable notice. */
export function ruleStatus(db: Pick<AppDb, 'select'>, rulesResult: LoadRulesResult = loadAllRules()): DataStatus['rules'] {
  const last = lastRuleChange(db);
  const lines = ruleErrorLines(rulesResult.errors);
  const row = { name: `${RULES_STATUS_NAME} · phiên bản ${rulesResult.version}`, modified: last ? last.at.slice(0, 16) : '', ...(lines.length ? { error: lines.join('\n') } : {}) };
  const notice = retiredChildrenEnvNotice();
  return notice ? [row, { name: notice, modified: '' }] : [row];
}

/** `data_status(conn)`. */
export function dataStatus(db: Pick<AppDb, 'select'>, rulesResult?: LoadRulesResult): DataStatus {
  const cat = getMeta(db, 'catalog_refreshed_at');
  return {
    catalog_refreshed_at: cat, catalog_age: catalogAge(cat), catalog_count: getMeta(db, 'catalog_count'),
    odoo_source: getMeta(db, 'odoo_source'), odoo_source_date: getMeta(db, 'odoo_source_date'),
    collections_refreshed_at: getMeta(db, 'collections_refreshed_at'), rules: ruleStatus(db, rulesResult),
  };
}
