// How a refusal of POST /api/rules/drafts/[id]/apply is told (docs of the route: lib/rules/edit/rule-draft-errors.ts):
// the conflict is a state of the dialog, a blocked draft goes back to the errors of step 2, the other codes have one
// sentence each (`rulesEdit.confirm.error.<key>`), anything else is a generic error text.

import { apiErrorCode } from './draft-api-client';
import { IssueViewSchema, type IssueView } from './draft-api-types';
import { z } from 'zod';

export type ApplyMessageKey = 'notOpen' | 'nothing' | 'backup' | 'blocked' | 'reasonInvalid';
export type ApplyProblem = { key: ApplyMessageKey } | { text: string };

export type ApplyFailure =
  | { kind: 'conflict' }
  | { kind: 'blocked'; blocking: IssueView[] }
  | { kind: 'message'; key: ApplyMessageKey }
  | { kind: 'text'; text: string };

/** A failure as the route sent it; `other` is left for the caller to word (its error text needs the translator). */
export type ApplyFailureOrOther = Exclude<ApplyFailure, { kind: 'text' }> | { kind: 'other'; error: unknown };

const MESSAGE_OF: Record<string, ApplyMessageKey> = {
  DRAFT_NOT_OPEN: 'notOpen',
  DRAFT_NOT_FOUND: 'notOpen',
  NOTHING_TO_APPLY: 'nothing',
  BACKUP_FAILED: 'backup',
  REASON_INVALID: 'reasonInvalid',
};

const Blocking = z.array(IssueViewSchema).min(1);

export function applyFailureOf(error: unknown): ApplyFailureOrOther {
  const code = apiErrorCode(error);
  if (code === 'RULES_VERSION_CONFLICT') return { kind: 'conflict' };
  if (code === 'DRAFT_BLOCKED') {
    const blocking = Blocking.safeParse((error as { body: { blocking?: unknown } }).body.blocking);
    return blocking.success ? { kind: 'blocked', blocking: blocking.data } : { kind: 'message', key: 'blocked' };
  }
  const key = code === null ? undefined : MESSAGE_OF[code];
  return key ? { kind: 'message', key } : { kind: 'other', error };
}
