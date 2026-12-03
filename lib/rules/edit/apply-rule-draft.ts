// Apply a draft: the one write path of a rules change (import, hand edit, undo). In this order, so a refusal costs nothing:
//   1. the reason (1–500 characters, required) and the draft (it must be open);
//   2. the draft's change is PREPARED AGAIN on the rules as they are now: another version → RULES_VERSION_CONFLICT,
//      a blocking issue → DRAFT_BLOCKED (nothing written, nothing backed up);
//   3. an import or an undo (many units at once) is backed up first (VACUUM INTO cannot run inside a transaction); a
//      backup that fails refuses the change (BACKUP_FAILED). A hand edit is not backed up: the history and the undo
//      are enough;
//      A hand edit also records who decided what it touches that has no decision yet (stamp-missing-decisions.ts): the forms
//      have no Decision box any more, so the confirmation (actor, today, the reason) is the decision.
//   4. ONE BEGIN IMMEDIATE transaction: the images of the touched units before, applyRuleChangeSet with
//      `expectedVersion` (the check is repeated inside its lock, so two writers cannot both win), the images after,
//      the draft marked applied. Any error rolls all of it back.

import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { backupDatabase } from '@/lib/migrate/backup';
import { applyRuleChangeSet } from '../history/apply-rule-change-set';
import { prepareRuleChange } from './prepare-rule-change';
import { loadRulesBase, type EditDeps } from './read-rules-base';
import { RuleDraftError, versionConflict } from './rule-draft-errors';
import { stampMissingDecisions } from './stamp-missing-decisions';
import { getDraft, markDraftApplied, type RuleDraft } from './rule-drafts-store';
import { readUnitImages } from './touched-unit-images';

type Handle = Pick<DbHandle, 'db' | 'sqlite' | 'file'>;

export const BACKUP_PREFIX = 'before-rules-change';
export const MAX_REASON_LENGTH = 500;

export interface ApplyDeps extends EditDeps {
  /** Make the backup; returns its file (default: `backupDatabase` into the `backups` folder next to the database). */
  readonly backup?: (h: Handle) => string;
  readonly at?: string;
}

export interface ApplyDraftResult {
  readonly changeSetId: number;
  readonly rulesVersion: number;
  /** The backup made before the change; null for a hand edit. */
  readonly backupFile: string | null;
}

const defaultBackup = (h: Handle): string => backupDatabase(h.sqlite, { prefix: BACKUP_PREFIX, dir: path.join(path.dirname(h.file), 'backups') }).file;

function sourceRefOf(draft: RuleDraft): string | null {
  if (draft.kind === 'import') return `file:${draft.fileName ?? ''}${draft.fileSha256 ? `;sha256:${draft.fileSha256}` : ''}`;
  return draft.kind === 'undo' ? `undo:${draft.undoOfSetId ?? ''}` : null;
}

function checkedReason(reason: string): string {
  const text = reason.trim();
  if (text.length < 1 || text.length > MAX_REASON_LENGTH) throw new RuleDraftError('REASON_INVALID', `the reason must be 1 to ${MAX_REASON_LENGTH} characters`);
  return text;
}

function backedUp(h: Handle, make: (h: Handle) => string): string {
  try {
    return make(h);
  } catch (err) {
    throw new RuleDraftError('BACKUP_FAILED', `the backup before the change failed, nothing was changed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function applyRuleDraft(h: Handle, draftId: number, reason: string, deps: ApplyDeps = {}): ApplyDraftResult {
  const why = checkedReason(reason);
  const draft = getDraft(h, draftId);
  if (!draft) throw new RuleDraftError('DRAFT_NOT_FOUND', `draft ${draftId} not found`);
  if (draft.status !== 'open') throw new RuleDraftError('DRAFT_NOT_OPEN', `draft ${draftId} is not open (${draft.status})`);

  const base = loadRulesBase(h, deps);
  if (base.version !== draft.baseVersion) throw versionConflict(draft.baseVersion, base.version);
  const prepared = prepareRuleChange(base.set, draft.change, deps.schema ? { schema: deps.schema } : {});
  if (!prepared.canApply || !prepared.candidate) {
    throw new RuleDraftError('DRAFT_BLOCKED', 'the change cannot be applied: it has blocking issues', { blocking: prepared.blocking });
  }
  if (prepared.diff.length === 0) throw new RuleDraftError('NOTHING_TO_APPLY', 'the change no longer differs from the current rules');
  const at = deps.at ?? nowIso();
  const candidate = draft.kind === 'ui'
    ? stampMissingDecisions(prepared.candidate, prepared.diff, { decided_by: draft.actor, decided_on: at.slice(0, 10), source: 'Sửa trong app', note: why })
    : prepared.candidate;
  const units = prepared.diff.map((d) => d.unit);
  const backupFile = draft.kind === 'ui' ? null : backedUp(h, deps.backup ?? defaultBackup);

  const write = h.sqlite.transaction((): ApplyDraftResult => {
    const before = readUnitImages(h, units);
    const set = applyRuleChangeSet(
      h,
      candidate,
      { actor: draft.actor, source: draft.kind, reason: why, sourceRef: sourceRefOf(draft), expectedVersion: draft.baseVersion, at },
      deps.schema,
    );
    if (set.changeSetId === null) throw new RuleDraftError('NOTHING_TO_APPLY', 'the change no longer differs from the current rules');
    markDraftApplied(h, draftId, { changeSetId: set.changeSetId, before, after: readUnitImages(h, units) });
    return { changeSetId: set.changeSetId, rulesVersion: set.rulesVersion, backupFile };
  });
  return write.immediate();
}
