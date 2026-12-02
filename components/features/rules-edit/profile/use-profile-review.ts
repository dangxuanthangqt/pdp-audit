'use client';

import { useCallback, useState } from 'react';
import { ApiError } from '@/components/features/shared/api-client';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { discardDraft } from '../review/draft-api-client';
import type { CheckResult, IssueView } from '../review/draft-api-types';
import type { RowIndex } from './issue-field-map';
import type { DoneView } from './profile-done-block';
import { postRuleUnit } from './profile-rules-api';
import type { ProfileCheck } from './use-profile-check';

export type ReviewKind = 'save' | 'delete';
export type Flow =
  | { phase: 'edit' }
  | { phase: 'review'; kind: ReviewKind; check: CheckResult & { draftId: number } }
  | { phase: 'done'; done: DoneView };

/** What a press of "Review the changes" (or of Delete) led to. */
export type ReviewOutcome = 'review' | 'errors' | 'nothing' | 'conflict' | 'failed' | 'taken';

interface Args {
  mode: 'edit' | 'new';
  /** The unit a save is sent under (null: no code yet), and the unit a delete is sent under (the profile's current one). */
  saveUnit: string | null;
  deleteUnit: string | null;
  value: Record<string, unknown>;
  baseVersion: number;
  index: RowIndex;
  ownUnits: readonly string[];
  /** The code of the profile after a save. */
  slug: string;
  check: ProfileCheck;
}

/**
 * The step after editing: send the change for real (a stored draft), and move between form → review → done. The answer of
 * the real call is read like a check (its issues go to the fields). On the add page an answer that CHANGES a unit instead of
 * adding it means the code exists: the server would replace that profile, so the draft is dropped and nothing is reviewed.
 */
export function useProfileReview({ mode, saveUnit, deleteUnit, value, baseVersion, index, ownUnits, slug, check }: Args) {
  const errorText = useErrorText();
  const [flow, setFlow] = useState<Flow>({ phase: 'edit' });
  const [busy, setBusy] = useState<ReviewKind | null>(null);
  const [nothing, setNothing] = useState(false);
  const [deleteBlocking, setDeleteBlocking] = useState<IssueView[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<IssueView[]>([]);

  const run = useCallback(
    async (kind: ReviewKind): Promise<ReviewOutcome> => {
      const unit = kind === 'delete' ? deleteUnit : saveUnit;
      if (unit === null) return 'failed';
      setBusy(kind);
      setNothing(false);
      setFailure(null);
      setDeleteBlocking([]);
      setBlocked([]);
      try {
        const result = await postRuleUnit({ unit, value: kind === 'delete' ? null : value, baseVersion });
        const drop = () => (result.draftId === null ? undefined : void discardDraft(result.draftId).catch(() => undefined));
        if (kind === 'save' && mode === 'new' && result.diff.some((d) => d.unit === unit && d.change !== 'added')) {
          drop();
          check.adopt(result, { unit, value, index, ownUnits });
          return 'taken';
        }
        if (result.blocking.length > 0) {
          if (kind === 'delete') setDeleteBlocking(result.blocking);
          else check.adopt(result, { unit, value, index, ownUnits });
          return 'errors';
        }
        if (result.nothingChanged || result.draftId === null) {
          setNothing(true);
          return 'nothing';
        }
        setFlow({ phase: 'review', kind, check: { ...result, draftId: result.draftId } });
        return 'review';
      } catch (error) {
        if (error instanceof ApiError && error.status === 409 && (error.body as { code?: unknown } | null)?.code === 'RULES_VERSION_CONFLICT') {
          check.markConflict();
          return 'conflict';
        }
        setFailure(errorText(error, true) ?? '');
        return 'failed';
      } finally {
        setBusy(null);
      }
    },
    [baseVersion, check, deleteUnit, errorText, index, mode, ownUnits, saveUnit, value],
  );

  const back = useCallback(() => setFlow({ phase: 'edit' }), []);
  const recheck = useCallback(async () => {
    if (flow.phase !== 'review') return;
    await discardDraft(flow.check.draftId).catch(() => undefined);
    // The draft is gone: when the new attempt does not reach a review (errors, nothing to change, a moved version, a failure) the
    // review of the dead draft must not stay on screen; the form shows what the attempt found.
    if ((await run(flow.kind)) !== 'review') setFlow({ phase: 'edit' });
  }, [flow, run]);
  const applied = useCallback(
    (changeSetId: number) => {
      if (flow.phase !== 'review') return;
      const kind = flow.kind === 'delete' ? 'delete' : mode === 'new' ? 'new' : 'edit';
      setFlow({ phase: 'done', done: { kind, changeSetId, units: flow.check.diff.length, slug: kind === 'delete' ? null : slug } });
    },
    [flow, mode, slug],
  );
  const blockedBack = useCallback((issues: IssueView[]) => {
    setBlocked(issues);
    setFlow({ phase: 'edit' });
  }, []);

  return { flow, busy, nothing, deleteBlocking, failure, blocked, run, back, recheck, applied, blockedBack, clearNothing: () => setNothing(false) };
}
