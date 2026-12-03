'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { Banner } from '@/components/shell/banner';
import { Button } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import { historyFilterHref } from '@/components/features/rules-reports/rule-links';
import { ProfileReviewSteps } from '../profile/profile-review-steps';
import { useProfileLeaveGuard } from '../profile/use-profile-leave-guard';
import { discardDraft, postUndoOf } from '../review/draft-api-client';
import { summarizeDiff } from '../review/diff-view-model';
import { REASON_MAX } from '../review/reason-field';
import type { ReviewStepsCopy } from '../review/review-copy';
import { UndoDoneBlock } from './undo-done-block';
import { STARTING, type UndoPhase } from './undo-flow-state';
import { UndoRefusalNotice } from './undo-blocked-notice';
import { refusalOfCheck, refusalOfError } from './undo-refusal';

/** The words of the review steps for "undo change #id" (what the profile form's steps say is about a change to one profile). */
function useUndoCopy(id: number): ReviewStepsCopy {
  const t = useTranslations('rulesUndo');
  const key = String(id);
  return useMemo(() => ({
    discard: t('review.back'),
    discardFailed: t('review.backFailed'),
    applyPanel: t('review.applyPanel'),
    intro: t('review.intro'),
    openLabel: t('review.open'),
    waitImpact: t('review.waitImpact'),
    lockedStale: t('review.lockedStale'),
    reasonLabel: t('review.reasonLabel'),
    reasonHint: t('review.reasonHint', { id: key, max: String(REASON_MAX) }),
    conflictTitle: t('conflict.title'),
    conflictBody: t('conflict.body'),
    conflictAction: t('conflict.action'),
    title: t('confirm.title', { id: key }),
    applyLabel: t('confirm.apply'),
  }), [t, key]);
}

/**
 * /rules/history/<id>/undo once it is known that change set <id> can be tried: the draft that reverses it is made when the
 * page opens (one POST: a ref flag keeps React's double effect in development from making two drafts), then the same review
 * as any change (what changes, how many products change result, the reason, the confirm), then Done. A refusal of the server
 * is told in words by its code. Leaving the page drops a draft that was not applied. No toast: the result is on screen.
 */
export function UndoFlow({ id, initialReason }: { id: number; initialReason?: string }) {
  const t = useTranslations('rulesUndo');
  const router = useRouter();
  const errorText = useErrorText();
  const [state, setState] = useState<UndoPhase>(STARTING);
  const started = useRef(false);
  const doneFocus = useRef<HTMLDivElement>(null);
  const baseCopy = useUndoCopy(id);
  const draftId = state.phase === 'review' ? state.check.draftId : null;
  useProfileLeaveGuard({ dirty: false, draftId, finished: state.phase === 'done' });

  const start = useCallback(async () => {
    setState(STARTING);
    try {
      const check = await postUndoOf(id);
      const refusal = refusalOfCheck(check);
      setState(refusal ? { phase: 'refused', refusal } : { phase: 'review', check: { ...check, draftId: check.draftId! } });
    } catch (error) {
      setState({ phase: 'refused', refusal: refusalOfError(error) });
    }
  }, [id]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);

  useEffect(() => {
    if (state.phase === 'done') doneFocus.current?.focus();
  }, [state.phase]);

  /** Drop the draft that is shown and make a new one (the number it showed is no longer true, or the rules moved); a second call while one runs does nothing. */
  const restarting = useRef(false);
  const restart = useCallback(async () => {
    if (restarting.current) return;
    restarting.current = true;
    const stale = draftId;
    setState(STARTING); // the review and its buttons go away at once, so a second press has nothing to press
    try {
      if (stale !== null) await discardDraft(stale).catch(() => undefined);
      await start();
    } finally {
      restarting.current = false;
    }
  }, [draftId, start]);

  if (state.phase === 'done') return <UndoDoneBlock undoneId={id} done={state.done} focusRef={doneFocus} />;
  if (state.phase === 'starting') {
    return <p role="status" className="rounded-card bg-surface p-4 text-sm text-muted-foreground shadow-card sm:p-5">{t('starting')}</p>;
  }
  if (state.phase === 'refused') {
    const { refusal } = state;
    if (refusal.kind === 'failed') {
      return (
        <Banner variant="error" title={t('failed.title')} action={<Button variant="secondary" size="sm" onClick={() => void start()}>{t('failed.retry')}</Button>}>
          {errorText(refusal.error, true)}
        </Banner>
      );
    }
    return <UndoRefusalNotice id={id} refusal={refusal} autoFocus />;
  }
  const { check } = state;
  const removed = summarizeDiff(check.diff).removedProductTypes.length;
  const copy: ReviewStepsCopy = {
    ...baseCopy,
    removingTitle: t('review.removing', { n: removed, shown: formatInteger(removed) }),
    applyRemovingLabel: t('confirm.applyRemoving', { n: removed, shown: formatInteger(removed) }),
  };
  return (
    <ProfileReviewSteps
      key={check.draftId}
      check={check}
      copy={copy}
      initialReason={initialReason}
      onBack={() => router.push(historyFilterHref({ set: id }))}
      onApplied={(changeSetId, backup) => setState({ phase: 'done', done: { changeSetId, units: check.diff.length, backup } })}
      onBlocked={(issues) => {
        // The server found errors at apply time: this draft can never be applied, so drop it (the screen no longer holds it).
        void discardDraft(check.draftId).catch(() => undefined);
        setState({ phase: 'refused', refusal: { kind: 'invalid', issues } });
      }}
      onReopen={() => void restart()}
      onRecheck={restart}
    />
  );
}
