'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { ApiError } from '@/components/features/shared/api-client';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { Button } from '@/components/ui/button';
import { applyFailureOf, type ApplyProblem } from '../review/apply-error-text';
import { ConfirmChangeDialog } from '../review/confirm-change-dialog';
import { summarizeDiff } from '../review/diff-view-model';
import { DiffSummary } from '../review/diff-summary';
import { applyDraft, discardDraft } from '../review/draft-api-client';
import type { CheckResult, IssueView } from '../review/draft-api-types';
import { ImpactPanel } from '../review/impact-panel';
import { applyLockOf } from '../review/impact-view-model';
import { REASON_MAX } from '../review/reason-field';
import type { ReviewCopy, ReviewStepsCopy } from '../review/review-copy';
import { useImpactPoll } from '../review/use-impact-poll';
import { getLastChange } from './profile-rules-api';

interface Props {
  check: CheckResult & { draftId: number };
  /** Back to the form (the draft is already dropped on the server). */
  onBack: () => void;
  /** Written: the change set's number, and the backup made before it (null: none). */
  onApplied: (changeSetId: number, backup: string | null) => void;
  /** The server found errors in the draft at apply time: back to the form with them. */
  onBlocked: (issues: IssueView[]) => void;
  /** The rules moved: rebuild the form from the new rules. */
  onReopen: () => void;
  /** Drop this draft and make a new one from the same change (the number it showed is no longer true, or was never worked out). */
  onRecheck: () => Promise<void>;
  /** Other words (the History's undo screen speaks of an undo, not of a change to a profile); each one left out keeps the profile form's. */
  copy?: ReviewStepsCopy;
  /** The first text of the reason box (the undo shortcut after a save fills it); the person can change it. */
  initialReason?: string;
}

/** The words of the review blocks for "a change to this profile" (they were written for "a file"). */
function useProfileCopy(lastId: number | null): ReviewCopy {
  const t = useTranslations('rulesProfileEdit');
  const tCode = useTranslations('rulesProfileEdit.review.code') as unknown as (key: string) => string;
  const tError = useTranslations('rulesProfileEdit.review.error');
  return useMemo(
    () => ({
      discard: t('review.back'),
      discardFailed: t('review.backFailed'),
      recheck: t('review.recheck'),
      slowBody: t('review.slowBody'),
      impactCodes: Object.fromEntries(['DRAFT_BLOCKED', 'DRAFT_CORRUPT', 'IMPACT_JOB_FAILED', 'IMPACT_NOT_COMPUTED'].map((code) => [code, tCode(code)])),
      reasonHint: t('review.reasonHint', { max: String(REASON_MAX) }),
      removingTitle: t('review.removingTitle', { n: 1 }),
      conflictTitle: lastId === null ? t('conflict.titleUnknown') : t('conflict.title', { id: String(lastId) }),
      conflictBody: t('conflict.body'),
      conflictAction: t('conflict.reopen'),
      applyErrors: { notOpen: tError('notOpen'), nothing: tError('nothing'), blocked: tError('blocked') },
    }),
    [t, tCode, tError, lastId],
  );
}

/**
 * The review of a draft of this profile: what changes (the same blocks as the import), how many products change result (asked
 * every 2 s until final), then the confirm step. Apply opens only once the effect is known (or could not be worked out) and
 * is never open while it is stale. "Back to editing" drops the draft first, so no draft stays that the form no longer shows.
 */
export function ProfileReviewSteps({ check, onBack, onApplied, onBlocked, onReopen, onRecheck, copy: words, initialReason = '' }: Props) {
  const t = useTranslations('rulesProfileEdit.review');
  const tApply = useTranslations('rulesEdit.apply');
  const errorText = useErrorText();
  const poll = useImpactPoll(check.draftId);
  const lock = applyLockOf(poll.impact);
  const summary = summarizeDiff(check.diff);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(initialReason);
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<ApplyProblem | null>(null);
  const [backing, setBacking] = useState(false);
  const [backFailed, setBackFailed] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [lastId, setLastId] = useState<number | null>(null);
  const focusRef = useRef<HTMLParagraphElement>(null);
  const own = useProfileCopy(lastId);
  const copy = useMemo(() => ({ ...own, ...words }), [own, words]);

  useEffect(() => focusRef.current?.focus(), []);
  useEffect(() => {
    if (!conflict) return;
    let live = true;
    void getLastChange().then((found) => live && setLastId(found?.id ?? null));
    return () => {
      live = false;
    };
  }, [conflict]);

  async function back() {
    setBacking(true);
    setBackFailed(false);
    try {
      await discardDraft(check.draftId);
      onBack();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) onBack();
      else setBackFailed(true);
    } finally {
      setBacking(false);
    }
  }

  async function recheck() {
    setRechecking(true);
    try {
      await onRecheck();
    } finally {
      setRechecking(false);
    }
  }

  async function apply(why: string) {
    setPending(true);
    setError(null);
    try {
      const done = await applyDraft(check.draftId, why);
      onApplied(done.changeSetId, done.backup);
    } catch (e) {
      const failure = applyFailureOf(e);
      if (failure.kind === 'conflict') setConflict(true);
      else if (failure.kind === 'blocked') onBlocked(failure.blocking);
      else setError(failure.kind === 'message' ? { key: failure.key } : { text: errorText(e, true) ?? '' });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Panel title={t('changesPanel')} id="profile-review">
        <div className="flex flex-col gap-6">
          <DiffSummary result={check} focusRef={focusRef} onDiscard={() => void back()} discarding={backing} discardFailed={backFailed} copy={copy} />
          <ImpactPanel impact={poll.impact} retrying={poll.retrying} onRecheck={() => void recheck()} rechecking={rechecking} copy={copy} />
        </div>
      </Panel>
      <Panel title={copy.applyPanel ?? t('applyPanel')} id="profile-apply">
        <p className="max-w-prose text-sm text-pretty text-muted-foreground">{copy.intro ?? t('intro')}</p>
        <div className="flex flex-col items-start gap-2">
          <Button disabled={lock !== null} onClick={() => setOpen(true)}>{copy.openLabel ?? tApply('open')}</Button>
          {lock ? <p className="text-sm text-pretty text-muted-foreground">{lock === 'wait' ? (copy.waitImpact ?? tApply('waitImpact')) : (copy.lockedStale ?? t('lockedStale'))}</p> : null}
        </div>
      </Panel>
      <ConfirmChangeDialog
        open={open} onOpenChange={setOpen} copy={copy}
        summary={{ n: summary.total, added: summary.added, changed: summary.changed, removed: summary.removed }}
        removing={summary.removedProductTypes.length} impactUnknown={poll.impact?.status === 'failed'}
        reason={reason} onReasonChange={(next) => { setReason(next); setError(null); }}
        pending={pending} conflict={conflict} error={error} onSubmit={(why) => void apply(why)}
        onRecheck={() => (conflict ? onReopen() : (setOpen(false), void recheck()))}
      />
    </>
  );
}
