// `npm run rules:sync` (until the cutover): Python tool → the 9 copies → importer → ONE `python-sync` change set in
// the app database. Then review the diff of the copies and the change table, re-export the golden data when the parity
// sample turns red where expected, and commit copies + golden together (docs/dev-setup.md, phase 08).
//
//   exit 0  synced, or "No rule changes" (nothing written, no history row)
//   exit 1  the importer, the pre-write check or the database refused (also: the latest change was made in the app and
//           --overwrite-app-changes was not given): the copies may have changed, the database did not
//   exit 2  bad usage, or the Python folder (or one of its 9 files) is missing

import os from 'node:os';
import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import { importIntoDatabase } from '@/lib/rules/import/import-into-database';
import { rulesImportInputs } from '@/lib/rules/import/rules-import-fingerprint';
import { upgradeStoredRules } from '@/lib/rules/schema-upgrades/upgrade-stored-rules';
import { issueLines } from './check-rules-import';
import { copyPythonRuleFiles } from './copy-python-rule-files';

export const SYNC_REASON = 'Đồng bộ từ file gốc';
export const SYNC_OVERWRITE_REASON = 'Đồng bộ từ file gốc (ghi đè thay đổi trong app)';

export interface SyncRulesOptions {
  projectRoot: string;
  pythonRoot: string;
  /** Opened only once the copies are in place (a missing Python folder never creates a database). */
  openHandle: () => Pick<DbHandle, 'db' | 'sqlite'>;
  actor: string;
  /** Take the copies over a change made in the app (--overwrite-app-changes); refused without it. */
  overwriteAppChanges?: boolean;
}

export interface SyncRulesOutcome {
  code: 0 | 1 | 2;
  lines: string[];
}

/** Who runs the sync: PDP_RULES_ACTOR, else the OS user name. */
export function syncActor(env: NodeJS.ProcessEnv = process.env): string {
  const named = env.PDP_RULES_ACTOR?.trim();
  if (named) return named;
  try {
    return os.userInfo().username || 'developer';
  } catch {
    return 'developer';
  }
}

export function syncRulesFromPython(o: SyncRulesOptions): SyncRulesOutcome {
  const copied = copyPythonRuleFiles(o.projectRoot, o.pythonRoot);
  if (!copied.ok) return { code: 2, lines: [`Python rule files not found (read-only source ${o.pythonRoot}):`, ...copied.missing.map((f) => `  ${f}`)] };
  const lines = copied.changed.length ? copied.changed.map((f) => `Copied from Python: ${f}`) : ['The 9 copies already match the Python files'];
  const handle = o.openHandle();
  const upgraded = upgradeStoredRules(handle);
  if (upgraded.issues.length) return { code: 1, lines: [...lines, 'Stored rules cannot be upgraded; nothing written:', ...issueLines(upgraded.issues)] };
  const reason = o.overwriteAppChanges ? SYNC_OVERWRITE_REASON : SYNC_REASON;
  const inputs = rulesImportInputs(o.projectRoot);
  const res = importIntoDatabase(handle, { projectRoot: o.projectRoot, inputs, actor: o.actor, reason, overwriteAppChanges: o.overwriteAppChanges });
  if (!res.ok) return { code: 1, lines: [...lines, 'Import refused; the database was not changed:', ...issueLines(res.issues)] };
  const done = [...lines, ...issueLines(res.warnings)];
  if (res.changeSetId === null) return { code: 0, lines: [...done, 'No rule changes'] };
  const units = new Set(res.changes.map((c) => c.unit)).size;
  return { code: 0, lines: [...done, `Synced: ${units} units, ${res.changes.length} changes (change set #${res.changeSetId}, rules version ${res.rulesVersion})`] };
}

/** Default Python folder: the Python tool next to this app. */
export const defaultPythonRoot = (projectRoot: string): string => path.resolve(projectRoot, '..', 'lovepop-pdp-audit');
