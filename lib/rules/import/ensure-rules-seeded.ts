// Since the cutover the app database is the only source of the rules: this only fills EMPTY rule tables from
// rules/rules-seed.json (rules-seed.ts), and never touches tables that hold rules. Called at exactly three places
// (lazily once per process in the default path of loadAllRules, at worker start, in db:migrate); never under Vitest
// except in its own test. Never throws: every failure is returned, the app keeps running.
//
//   1. upgradeStoredRules: a row newer than this app (or one that cannot be upgraded) → `blocked`, nothing written
//      (RULE_SCHEMA_TOO_NEW block for Vi);
//   2. the tables hold rules → `current` (nothing read, nothing written);
//   3. a failure already recorded for this seed fingerprint → `failed` again WITHOUT seeding (retried when the
//      fingerprint changes, i.e. a new build);
//   4. seed (seed-into-database.ts) → `seeded`;
//   5. a content failure (the seed does not read, the pre-write check refuses): `meta.rules_import_error` =
//      {fingerprint, message (bounded), at} written once, and `failed` with RULES_EMPTY;
//   6. a transient failure (database busy, locked or full, an I/O error, a database file that cannot be opened; a file
//      locked or denied): `retry`, nothing recorded.

import type { DbHandle } from '@/lib/db/client';
import { getProjectRoot } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { formatIssue, RULE_SCHEMA_TOO_NEW, RULES_EMPTY, RULES_STALE, type RuleIssue } from '../rule-issue';
import { upgradeStoredRules } from '../schema-upgrades/upgrade-stored-rules';
import { rulesSeedFingerprint } from './rules-seed';
import { boundedErrorText, readImportError, recordImportError, rulesImportBlock, type RulesImportBlock } from './rules-import-status';
import { hasRules, seedIntoDatabase } from './seed-into-database';

export type EnsureRulesResult =
  | { status: 'current' }
  | { status: 'seeded'; changeSetId: number | null; changes: number; rulesVersion: number }
  /** `importerRan` false: the failure was already recorded for this fingerprint. */
  | { status: 'failed'; block: RulesImportBlock; importerRan: boolean }
  /** Transient: nothing recorded; call again later (the block says what holds until then). */
  | { status: 'retry'; block: RulesImportBlock }
  /** The stored rules cannot be brought to this app's schema: nothing written over them. */
  | { status: 'blocked'; block: RulesImportBlock; issues: RuleIssue[] };

export interface EnsureRulesOptions {
  /** Where rules/rules-seed.json is (default: the project root). */
  projectRoot?: string;
  /** Timestamp of a change set or a recorded failure (default now). */
  at?: string;
}

type Handle = Pick<DbHandle, 'db' | 'sqlite'>;

const STARTUP_ACTOR = 'app-startup';
const TRANSIENT_FILE_CODES = new Set(['EBUSY', 'EPERM', 'EACCES']);

/** Busy, locked or full database, an I/O error or a file that cannot be opened or is held/denied: retried, never recorded. */
export function isTransientImportError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' && (/^SQLITE_(BUSY|LOCKED|FULL|IOERR|CANTOPEN)/.test(code) || TRANSIENT_FILE_CODES.has(code));
}

const issueLines = (issues: readonly RuleIssue[]) => issues.filter((i) => i.severity === 'error').map((i) => `${i.code} ${formatIssue(i)}`);
const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** RULES_EMPTY when the tables are empty, RULES_STALE otherwise (stale when they cannot even be read). */
function blockOf(h: Handle, message: string): RulesImportBlock {
  let present = true;
  try {
    present = hasRules(h);
  } catch {
    // Unreadable tables: the checks are blocked either way.
  }
  return rulesImportBlock(present ? RULES_STALE : RULES_EMPTY, message);
}

function failed(h: Handle, fingerprint: string | null, message: string, at: string, importerRan: boolean): EnsureRulesResult {
  const block = blockOf(h, message);
  try {
    const known = readImportError(h);
    if (!known || known.fingerprint !== fingerprint || known.message !== message) recordImportError(h, { fingerprint, message, at });
    return { status: 'failed', block, importerRan };
  } catch (err) {
    console.warn(`[rules-seed] could not record the rules seed failure: ${errorText(err)}`);
    return { status: 'failed', block: { ...block, technical: `${block.technical} (the failure could not be recorded: ${errorText(err)})` }, importerRan };
  }
}

export function ensureRulesSeeded(h: Handle, opts: EnsureRulesOptions = {}): EnsureRulesResult {
  const root = opts.projectRoot ?? getProjectRoot();
  const at = opts.at ?? nowIso();
  let fingerprint: string | null = null;
  try {
    const upgraded = upgradeStoredRules(h, undefined, { at });
    if (upgraded.issues.length) {
      const code = upgraded.issues.some((i) => i.code === RULE_SCHEMA_TOO_NEW) ? RULE_SCHEMA_TOO_NEW : RULES_STALE;
      return { status: 'blocked', block: rulesImportBlock(code, boundedErrorText(issueLines(upgraded.issues))), issues: upgraded.issues };
    }
    if (hasRules(h)) return { status: 'current' };
    fingerprint = rulesSeedFingerprint(root);
    const known = readImportError(h);
    if (known && known.fingerprint === fingerprint) return failed(h, fingerprint, known.message, at, false);
    const res = seedIntoDatabase(h, { projectRoot: root, actor: STARTUP_ACTOR, at });
    if (!res.ok) return failed(h, fingerprint, boundedErrorText(issueLines(res.issues)), at, true);
    if (res.changeSetId === null) return { status: 'current' };
    return { status: 'seeded', changeSetId: res.changeSetId, changes: res.changes.length, rulesVersion: res.rulesVersion };
  } catch (err) {
    const message = boundedErrorText([errorText(err)]);
    if (isTransientImportError(err)) return { status: 'retry', block: blockOf(h, message) };
    return failed(h, fingerprint, message, at, true);
  }
}
