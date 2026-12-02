// An undo that did not become a draft to review, as the screen tells it. The server says WHY in a code (and what stands in
// the way); each code gets its own sentence in the UI language (`rulesUndo.*`), the server's English line is never shown.

import { z } from 'zod';
import { ApiError } from '@/components/features/shared/api-client';
import { apiErrorCode } from '../review/draft-api-client';
import { IssueViewSchema, type CheckResult, type IssueView } from '../review/draft-api-types';

/** A later change set that stands in the way, as `UNDO_BLOCKED` names it. */
export interface BlockingSet {
  id: number;
  at: string;
  actor: string;
  source: string;
  units: string[];
}

export type Refusal =
  | { kind: 'blocked'; sets: BlockingSet[] }
  | { kind: 'drift'; units: string[] }
  | { kind: 'notPossible' }
  | { kind: 'alreadyUndone'; by: number }
  | { kind: 'invalid'; issues: IssueView[] }
  | { kind: 'nothing' }
  | { kind: 'failed'; error: unknown };

const BlockedBody = z.object({
  blockedBy: z.array(z.object({ id: z.number().int(), at: z.string(), actor: z.string(), source: z.string(), units: z.array(z.string()) })).min(1),
});
const DriftBody = z.object({ units: z.array(z.string()).min(1) });

/** Sources whose change sets were written through a draft, so the undo screen can open for them. */
export const UNDOABLE_SOURCES: readonly string[] = ['import', 'ui', 'undo'];

/** The refusal an error from POST /api/rules/drafts {undoOf} stands for; an error of another kind is a `failed` one. */
export function refusalOfError(error: unknown): Refusal {
  const code = apiErrorCode(error);
  const body = error instanceof ApiError ? error.body : null;
  if (code === 'UNDO_BLOCKED') {
    const parsed = BlockedBody.safeParse(body);
    if (parsed.success) return { kind: 'blocked', sets: parsed.data.blockedBy };
  }
  if (code === 'UNDO_DRIFT') {
    const parsed = DriftBody.safeParse(body);
    if (parsed.success) return { kind: 'drift', units: parsed.data.units };
  }
  if (code === 'UNDO_NOT_POSSIBLE') return { kind: 'notPossible' };
  return { kind: 'failed', error };
}

/** A 2xx answer that stored no draft: the undo would leave errors, or there is nothing to undo; null when a draft was stored. */
export function refusalOfCheck(check: CheckResult): Refusal | null {
  if (check.draftId !== null) return null;
  if (check.blocking.length > 0) return { kind: 'invalid', issues: z.array(IssueViewSchema).parse(check.blocking) };
  return { kind: 'nothing' };
}

/** Every blocker could itself be undone from the screen (then "undo the newest first" is a way on). */
export const allUndoable = (sets: readonly BlockingSet[]): boolean => sets.every((s) => UNDOABLE_SOURCES.includes(s.source));
