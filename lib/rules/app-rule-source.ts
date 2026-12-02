// The rule source of the running app (web, worker, CLI): the rule tables of the process database, the only source of
// the rules since the cutover. Before the first read empty rule tables are filled from rules/rules-seed.json
// (ensureRulesSeeded; tables holding rules are never touched) — lazily
// in the web and the CLI (the first loadAllRules), at start in the worker (worker/main.ts), in `npm run db:migrate`
// (lib/db/migrate-cli.ts). Never under Vitest (tests have their own default source), never in scripts/start.ts,
// scripts/backup.ts or db:rollback-rules.
//
// Once per process and database file. Run again only when the outcome was transient (`retry`: the database or a file
// was busy; not before RETRY_BACKOFF_MS, calls in between reuse it), or when it blocks (failed seed, rules of a newer
// app) and the rules version moved since (someone restored a backup): a fixed problem then clears without a restart.
// An outcome is logged when its line differs from the last one logged (no repeat per request while it holds). The
// block is shown as a whole-rules issue: RULES_STALE stops the checking jobs only; the Odoo load, the season pages and
// the catalog job keep using the last good value of their own unit (controller decision 4). With no rules at all
// (RULES_EMPTY) or rules of a newer app there is no last good value: those refuse too.

import { getDbHandle, type DbHandle } from '@/lib/db/client';
import { readRulesVersionText } from './history/write-rule-change-set';
import { ensureRulesSeeded, type EnsureRulesOptions, type EnsureRulesResult } from './import/ensure-rules-seeded';
import { rulesImportBlockIssue } from './import/rules-import-status';
import { warnRetiredChildrenEnvOnce } from './retired-children-env';
import type { RuleIssue } from './rule-issue';
import { createDatabaseRuleSource } from './sources/database-rule-source';
import type { RuleSource } from './sources/rule-source';

/** After a transient `retry`, how long calls reuse it before ensureRulesSeeded runs again. */
export const RETRY_BACKOFF_MS = 2000;

interface ImportState {
  readonly file: string;
  readonly result: EnsureRulesResult;
  /** rules_version when the outcome was reached. */
  readonly version: string;
  readonly issue: RuleIssue | null;
  /** Date.now() when the outcome was reached. */
  readonly at: number;
}

let state: ImportState | null = null;
/** The last line logged; null after `current`, so a problem that comes back is logged again. */
let lastLogged: string | null = null;

const blockOf = (r: EnsureRulesResult) => ('block' in r ? r.block : null);

function describe(r: EnsureRulesResult): string {
  if (r.status === 'current') return 'rules are current';
  if (r.status === 'seeded') return `empty rules filled from rules/rules-seed.json: ${r.changes} change(s), change set ${r.changeSetId ?? 'none'}, rules version ${r.rulesVersion}`;
  return `rules not brought up to date (${r.status}): ${r.block.technical}`;
}

function mustRun(h: Pick<DbHandle, 'db' | 'file'>): boolean {
  if (state === null || state.file !== h.file) return true;
  if (state.result.status === 'retry') return Date.now() - state.at >= RETRY_BACKOFF_MS;
  return state.issue !== null && readRulesVersionText(h) !== state.version;
}

function logOnChange(result: EnsureRulesResult, log: (line: string) => void): void {
  if (result.status === 'current') {
    lastLogged = null;
    return;
  }
  const line = `[rules] ${describe(result)}`;
  if (line === lastLogged) return;
  lastLogged = line;
  log(line);
}

/** ensureRulesSeeded once per process and database (see the header); logs an outcome that changed. */
export function ensureRulesOnce(
  h: Pick<DbHandle, 'db' | 'sqlite' | 'file'>, log: (line: string) => void = console.log, opts: EnsureRulesOptions = {},
): EnsureRulesResult {
  if (!mustRun(h)) return state!.result;
  const result = ensureRulesSeeded(h, opts);
  const block = blockOf(result);
  let version = '0';
  try {
    version = readRulesVersionText(h);
  } catch {
    // The tables cannot be read: the next call tries again once the version can be read and moves.
  }
  state = { file: h.file, result, version, issue: block ? rulesImportBlockIssue(block) : null, at: Date.now() };
  logOnChange(result, log);
  return result;
}

/** The import block of this process as a whole-rules issue, or null (nothing ran yet, or the rules are current). */
export const rulesImportIssue = (): RuleIssue | null => state?.issue ?? null;

/** Tests only: forget the outcome and the last line logged. */
export function resetRulesImportState(): void {
  state = null;
  lastLogged = null;
}

/** The app's default rule source: the process database, seeded first when empty (once). */
export function appRuleSource(): RuleSource {
  const h = getDbHandle();
  warnRetiredChildrenEnvOnce();
  ensureRulesOnce(h);
  return createDatabaseRuleSource(h);
}
