// What the draft routes (app/api/rules/{drafts,export,schema}) share: one body shape for an answer, one mapping from
// the services' refusals to HTTP, the route id. An issue goes out as its code, its place (unit and field, and the spot
// in an uploaded file), the sentence key + values the screen translates (issue-sentence-keys.ts) and the technical line
// to copy; never as a stack trace.

import { z } from 'zod';
import { BackupFailed } from '@/lib/migrate/backup';
import { HttpError } from '@/lib/jobs/request-guards';
import { RuleChangeSetRefused } from '../history/apply-rule-change-set';
import type { RuleIssue } from '../rule-issue';
import type { DraftOutcome } from './create-rule-draft';
import { issueLocation, type FileUnitValue } from './issue-location';
import { issueSentenceKey } from './issue-sentence-keys';
import { RuleDraftError } from './rule-draft-errors';
import type { RuleDraft } from './rule-drafts-store';
import { RuleFileRefused } from './rule-file-upload';

export const DraftId = z.string().regex(/^[1-9]\d{0,9}$/, 'not a draft id');

export function issueView(issue: RuleIssue, fileUnits?: readonly FileUnitValue[]) {
  const { key, params } = issueSentenceKey(issue);
  return { code: issue.code, severity: issue.severity, unit: issue.unit, path: issue.path, sentence: { key, params }, location: issueLocation(issue, fileUnits) };
}

export const issueViews = (issues: readonly RuleIssue[], fileUnits?: readonly FileUnitValue[]) => issues.map((i) => issueView(i, fileUnits));

/** The JSON of a DraftOutcome (the units of an uploaded file stay on the server). */
export function outcomeBody(out: DraftOutcome) {
  const { fileUnits, blocking, warnings, ...rest } = out;
  return { ...rest, blocking: issueViews(blocking, fileUnits), warnings: issueViews(warnings, fileUnits) };
}

/** The draft as a client sees it: who, what kind, status; never the stored change nor the unit images kept for undo. */
export function draftSummary(d: RuleDraft) {
  const { id, createdAt, kind, actor, baseVersion, fileName, fileSha256, undoOfSetId, status, appliedChangeSetId } = d;
  return { id, createdAt, kind, actor, baseVersion, fileName, fileSha256, undoOfSetId, status, appliedChangeSetId, changeKind: d.change.kind };
}

const STATUS: Record<RuleDraftError['code'], number> = {
  DRAFT_NOT_FOUND: 404,
  DRAFT_NOT_OPEN: 409,
  DRAFT_CORRUPT: 500,
  DRAFT_BLOCKED: 409,
  NOTHING_TO_APPLY: 409,
  REASON_INVALID: 400,
  BACKUP_FAILED: 500,
  RULES_UNREADABLE: 500,
  UNDO_NOT_POSSIBLE: 409,
  UNDO_BLOCKED: 409,
  UNDO_DRIFT: 409,
};

const BACKUP_FAILED_SENTENCE = 'The backup before the change failed, so nothing was changed.';

/** The backup error carries a local path and a disk message: the client gets a fixed sentence and the code, the log the detail. */
function backupFailed(detail: string): HttpError {
  console.error('[rules draft] BACKUP_FAILED:', detail);
  return new HttpError(500, BACKUP_FAILED_SENTENCE, { code: 'BACKUP_FAILED' });
}

/** Run a service call; its refusals become HttpError (`{error, code, …}`), anything else is left for `handle` (500). */
export async function mapDraftErrors<T>(run: () => Promise<T> | T): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof RuleFileRefused) throw new HttpError(err.status, err.message, { code: err.code });
    if (err instanceof RuleChangeSetRefused) throw new HttpError(409, err.message, { code: err.code });
    if (err instanceof BackupFailed) throw backupFailed(err.message);
    if (err instanceof RuleDraftError) {
      if (err.code === 'BACKUP_FAILED') throw backupFailed(err.message);
      const { blocking, issues, ...extra } = err.extra;
      const shown = Array.isArray(blocking) ? { blocking: issueViews(blocking as RuleIssue[]) } : Array.isArray(issues) ? { issues: issueViews(issues as RuleIssue[]) } : {};
      throw new HttpError(STATUS[err.code], err.message, { code: err.code, ...shown, ...extra });
    }
    throw err;
  }
}
