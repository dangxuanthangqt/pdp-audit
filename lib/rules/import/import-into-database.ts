// Write what the importer makes of the Python copies into the rule tables, as ONE `python-sync` change set (shared by
// `npm run rules:sync` and `ensureRulesCurrent`). In order, nothing written unless every step passes:
//   1. the overwrite guard: the latest change set that is not a schema upgrade must come from a rebuildable source
//      (python-sync, seed): a change made in the app (a later `ui` source) is never overwritten by the copies, neither
//      at startup nor by a plain `rules:sync`. Only `rules:sync --overwrite-app-changes` (a developer, on purpose)
//      skips it; the change set is still `python-sync` and its reason says so, the history keeps both;
//   2. the importer: any error → refused;
//   3. the pre-write validation (validate-before-write.ts): any blocking issue → refused;
//   4. one BEGIN IMMEDIATE transaction: applyRuleChangeSet (a savepoint inside it; no change → no change set) +
//      `meta.rules_import_fingerprint` + the recorded import error cleared. A comment-only edit of a copy changes the
//      fingerprint but no rule: no change set, the fingerprint is still updated.
// The caller runs upgradeStoredRules first (applyRuleChangeSet refuses rows of an older schema version).

import { desc, ne } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleChangeSets } from '@/lib/db/schema/rules';
import { applyRuleChangeSet, RuleChangeSetRefused, type RuleChangeSetResult } from '../history/apply-rule-change-set';
import { isRebuildableRuleSource, RuleChangeSource } from '../history/write-rule-change-set';
import { WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import { hasErrors } from './import-issues';
import { importRulesFromPythonCopies } from './import-rules-from-python-copies';
import { deleteMeta, RULES_IMPORT_ERROR_META_KEY, RULES_IMPORT_FINGERPRINT_META_KEY, writeMeta } from './rules-import-status';
import type { RulesImportInputs } from './rules-import-fingerprint';
import { blockingIssuesBeforeWrite } from './validate-before-write';

/** A change set made in the app exists after the last sync: the copies may not overwrite it. */
export const RULES_IMPORT_OVERWRITE_REFUSED = 'RULES_IMPORT_OVERWRITE_REFUSED';
/** The rules:sync flag that takes the Python copies over changes made in the app. */
export const OVERWRITE_APP_CHANGES_FLAG = '--overwrite-app-changes';

export interface ImportIntoDatabaseOptions {
  projectRoot: string;
  inputs: RulesImportInputs;
  actor: string;
  reason: string;
  /** Timestamp of the change set (default now). */
  at?: string;
  /** Skip the overwrite guard (rules:sync --overwrite-app-changes only; never at startup). */
  overwriteAppChanges?: boolean;
}

/** `warnings`: what the importer reported without refusing (e.g. a configuration without a display group). */
export type ImportIntoDatabaseResult = ({ ok: true; warnings: RuleIssue[] } & RuleChangeSetResult) | { ok: false; issues: RuleIssue[] };

type Handle = Pick<DbHandle, 'db' | 'sqlite'>;

class RefusedInsideTransaction extends Error {
  constructor(readonly issue: RuleIssue) {
    super(issue.message);
  }
}

/** Source of the latest change set that is not a schema upgrade (the app's own), or null when there is none. */
function latestNonUpgradeSource(h: Pick<DbHandle, 'db'>): string | null {
  const row = h.db.select({ source: ruleChangeSets.source }).from(ruleChangeSets).where(ne(ruleChangeSets.source, RuleChangeSource.enum.upgrade)).orderBy(desc(ruleChangeSets.id)).limit(1).get();
  return row?.source ?? null;
}

function overwriteRefusal(h: Pick<DbHandle, 'db'>): RuleIssue | null {
  const source = latestNonUpgradeSource(h);
  if (source === null || isRebuildableRuleSource(source)) return null;
  const message =
    `the latest rule change comes from "${source}" (made in the app), so the Python copies do not overwrite it; ` +
    `to take the Python copies over it on purpose: npm run rules:sync -- ${OVERWRITE_APP_CHANGES_FLAG}`;
  return { severity: 'error', code: RULES_IMPORT_OVERWRITE_REFUSED, unit: WHOLE_RULES_UNIT, path: '', message };
}

export function importIntoDatabase(h: Handle, opts: ImportIntoDatabaseOptions): ImportIntoDatabaseResult {
  const guard = (db: Pick<DbHandle, 'db'>) => (opts.overwriteAppChanges ? null : overwriteRefusal(db));
  const refused = guard(h);
  if (refused) return { ok: false, issues: [refused] };
  const imported = importRulesFromPythonCopies(opts.projectRoot);
  if (!imported.data || hasErrors(imported.issues)) return { ok: false, issues: imported.issues };
  const blocking = blockingIssuesBeforeWrite(imported.data);
  if (blocking.length) return { ok: false, issues: blocking };
  const data = imported.data;
  const write = h.sqlite.transaction((): RuleChangeSetResult => {
    const again = guard(h); // checked again inside the write lock
    if (again) throw new RefusedInsideTransaction(again);
    const res = applyRuleChangeSet(h, data, { actor: opts.actor, source: 'python-sync', reason: opts.reason, sourceRef: opts.inputs.sourceRef, at: opts.at });
    writeMeta(h, RULES_IMPORT_FINGERPRINT_META_KEY, opts.inputs.fingerprint);
    deleteMeta(h, RULES_IMPORT_ERROR_META_KEY);
    return res;
  });
  try {
    return { ok: true, warnings: imported.issues, ...write.immediate() };
  } catch (err) {
    if (err instanceof RefusedInsideTransaction) return { ok: false, issues: [err.issue] };
    if (err instanceof RuleChangeSetRefused) return { ok: false, issues: [...err.issues] };
    throw err;
  }
}
