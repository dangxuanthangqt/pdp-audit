// Until the cutover the database follows the Python copies shipped with the build. Phase 06 calls this at exactly three
// places (lazily once per process in the default path of loadAllRules, at worker start, in db:migrate); never under
// Vitest except in its own test. Never throws: every failure is returned, the app keeps running.
//
//   1. upgradeStoredRules: a row newer than this app (or one that cannot be upgraded) → `blocked`, nothing written,
//      nothing imported over it (RULE_SCHEMA_TOO_NEW block for Vi);
//   2. fingerprint (rules-import-fingerprint.ts) equal to `meta.rules_import_fingerprint` and rules present → `current`;
//   3. a failure already recorded for this fingerprint → `failed` again WITHOUT running the importer (no retry per
//      request; it retries when the fingerprint changes, i.e. a new build, or after a successful `npm run rules:sync`);
//   4. import into the database (import-into-database.ts) → `imported` (a change set, or none when only comments
//      changed: the fingerprint is updated either way);
//   5. a content failure (a copy that does not parse, a refused shape or annotation, the pre-write check, a change made
//      in the app): `meta.rules_import_error` = {fingerprint, message (bounded), at} written once, and `failed` with
//      RULES_STALE (the tables still hold rules: checking jobs stop) or RULES_EMPTY (no rules at all);
//   6. a transient failure (database busy or locked; a file locked or denied, e.g. by an antivirus): `retry`, nothing
//      recorded, nothing blocked for good: the next call tries again (phase 06: do not keep this result).

import { count } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { getProjectRoot } from '@/lib/db/paths';
import { ruleProductTypes, ruleShared } from '@/lib/db/schema/rules';
import { nowIso } from '@/lib/db/time';
import { formatIssue, RULE_SCHEMA_TOO_NEW, RULES_EMPTY, RULES_STALE, type RuleIssue } from '../rule-issue';
import { upgradeStoredRules } from '../schema-upgrades/upgrade-stored-rules';
import { importIntoDatabase } from './import-into-database';
import { rulesImportInputs, type RulesImportInputs } from './rules-import-fingerprint';
import { AUTO_SYNC_REASON } from '../rule-provenance-phrases';
import { boundedErrorText, readImportError, readImportFingerprint, recordImportError, rulesImportBlock, type RulesImportBlock } from './rules-import-status';

export type EnsureRulesResult =
  | { status: 'current' }
  | { status: 'imported'; changeSetId: number | null; changes: number; rulesVersion: number }
  /** `importerRan` false: the failure was already recorded for this fingerprint. */
  | { status: 'failed'; block: RulesImportBlock; importerRan: boolean }
  /** Transient: nothing recorded; call again later (the block says what holds until then). */
  | { status: 'retry'; block: RulesImportBlock }
  /** The stored rules cannot be brought to this app's schema: nothing imported over them. */
  | { status: 'blocked'; block: RulesImportBlock; issues: RuleIssue[] };

export interface EnsureRulesOptions {
  /** Where rules/, config/ and rules-sync/ are (default: the project root). */
  projectRoot?: string;
  /** Timestamp of a change set or a recorded failure (default now). */
  at?: string;
}

type Handle = Pick<DbHandle, 'db' | 'sqlite'>;

const STARTUP_ACTOR = 'app-startup';
const STARTUP_REASON = AUTO_SYNC_REASON;
const TRANSIENT_FILE_CODES = new Set(['EBUSY', 'EPERM', 'EACCES']);

/** Busy/locked database, or a file another program holds or denies: worth trying again, never recorded. */
export function isTransientImportError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' && (/^SQLITE_(BUSY|LOCKED)/.test(code) || TRANSIENT_FILE_CODES.has(code));
}

const issueLines = (issues: readonly RuleIssue[]) => issues.filter((i) => i.severity === 'error').map((i) => `${i.code} ${formatIssue(i)}`);
const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

function hasRules(h: Handle): boolean {
  const n = (t: typeof ruleShared | typeof ruleProductTypes) => h.db.select({ n: count() }).from(t).get()?.n ?? 0;
  return n(ruleShared) + n(ruleProductTypes) > 0;
}

/** RULES_STALE while the tables hold rules, RULES_EMPTY otherwise (stale when the tables cannot even be read). */
function staleOrEmpty(h: Handle, message: string): RulesImportBlock {
  let present = true;
  try {
    present = hasRules(h);
  } catch {
    // Unreadable tables: say "stale", the safer of the two for Vi (checks are blocked either way).
  }
  return rulesImportBlock(present ? RULES_STALE : RULES_EMPTY, message);
}

function failed(h: Handle, fingerprint: string | null, message: string, at: string, importerRan: boolean): EnsureRulesResult {
  const block = staleOrEmpty(h, message);
  try {
    const known = readImportError(h);
    if (!known || known.fingerprint !== fingerprint || known.message !== message) recordImportError(h, { fingerprint, message, at });
    return { status: 'failed', block, importerRan };
  } catch (err) {
    // Recording failed too (disk, lock): say so, the next call tries again.
    console.warn(`[rules-import] could not record the rules import failure: ${errorText(err)}`);
    return { status: 'failed', block: { ...block, technical: `${block.technical} (the failure could not be recorded: ${errorText(err)})` }, importerRan };
  }
}

export function ensureRulesCurrent(h: Handle, opts: EnsureRulesOptions = {}): EnsureRulesResult {
  const root = opts.projectRoot ?? getProjectRoot();
  const at = opts.at ?? nowIso();
  let inputs: RulesImportInputs | null = null;
  try {
    const upgraded = upgradeStoredRules(h, undefined, { at });
    if (upgraded.issues.length) {
      const code = upgraded.issues.some((i) => i.code === RULE_SCHEMA_TOO_NEW) ? RULE_SCHEMA_TOO_NEW : RULES_STALE;
      return { status: 'blocked', block: rulesImportBlock(code, boundedErrorText(issueLines(upgraded.issues))), issues: upgraded.issues };
    }
    inputs = rulesImportInputs(root);
    if (hasRules(h) && readImportFingerprint(h) === inputs.fingerprint) return { status: 'current' };
    const known = readImportError(h);
    if (known && known.fingerprint === inputs.fingerprint) return failed(h, inputs.fingerprint, known.message, at, false);
    const res = importIntoDatabase(h, { projectRoot: root, inputs, actor: STARTUP_ACTOR, reason: STARTUP_REASON, at });
    if (!res.ok) return failed(h, inputs.fingerprint, boundedErrorText(issueLines(res.issues)), at, true);
    return { status: 'imported', changeSetId: res.changeSetId, changes: res.changes.length, rulesVersion: res.rulesVersion };
  } catch (err) {
    const message = boundedErrorText([errorText(err)]);
    if (isTransientImportError(err)) return { status: 'retry', block: staleOrEmpty(h, message) };
    return failed(h, inputs?.fingerprint ?? null, message, at, true);
  }
}
