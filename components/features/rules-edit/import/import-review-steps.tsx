'use client';

import { useTranslations } from 'next-intl';
import { useState, type Ref } from 'react';
import { ConfirmChangeDialog } from '../review/confirm-change-dialog';
import { summarizeDiff } from '../review/diff-view-model';
import { DiffSummary } from '../review/diff-summary';
import type { CheckResult } from '../review/draft-api-types';
import { ImpactPanel } from '../review/impact-panel';
import { applyLockOf } from '../review/impact-view-model';
import { useImpactPoll } from '../review/use-impact-poll';
import { Button } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import type { FlowState } from './import-flow-state';
import { ImportPlainSummary } from './import-plain-summary';
import { ImportStepPanel } from './import-step-panel';

interface ImportReviewStepsProps {
  state: FlowState;
  check: CheckResult & { draftId: number };
  focusRef: Ref<HTMLParagraphElement>;
  discarding: boolean;
  discardFailed: boolean;
  onReasonChange: (reason: string) => void;
  onApply: (reason: string) => void;
  onRecheck: () => void;
  onDiscard: () => void;
}

/**
 * Steps 3 and 4 while a draft waits for the person: the change and its effect on products (asked every 2 s until final),
 * then the apply. Apply opens only once the effect is known (done) or could not be worked out (failed), and never while it is
 * stale: the number a person decides on must be there and still true. The poll lives here, so it stops when the steps go.
 */
export function ImportReviewSteps({ state, check, focusRef, discarding, discardFailed, onReasonChange, onApply, onRecheck, onDiscard }: ImportReviewStepsProps) {
  const t = useTranslations('rulesEdit');
  const poll = useImpactPoll(check.draftId);
  const [open, setOpen] = useState(false);
  const lock = applyLockOf(poll.impact);
  const summary = summarizeDiff(check.diff);
  const removing = check.file?.scope === 'full' ? summary.removedProductTypes.length : 0;
  const applying = state.phase === 'applying';

  return (
    <>
      <ImportStepPanel step={3} title={t('step.review')} state={t('state.units', { n: summary.total, shown: formatInteger(summary.total) })}>
        <div className="flex flex-col gap-6">
          <ImportPlainSummary diff={check.diff} />
          <DiffSummary result={check} focusRef={focusRef} onDiscard={onDiscard} discarding={discarding} discardFailed={discardFailed} />
          <ImpactPanel impact={poll.impact} retrying={poll.retrying} onRecheck={onRecheck} rechecking={false} />
        </div>
      </ImportStepPanel>
      <ImportStepPanel step={4} title={t('step.apply')} state={t('state.waitingYou')}>
        <div className="flex flex-col gap-3">
          <p className="max-w-prose text-sm text-pretty text-muted-foreground">{t('apply.intro')}</p>
          <div className="flex flex-col items-start gap-2">
            <Button disabled={lock !== null} onClick={() => setOpen(true)}>{t('apply.open')}</Button>
            {lock ? <p className="text-sm text-pretty text-muted-foreground">{lock === 'wait' ? t('apply.waitImpact') : t('apply.lockedStale')}</p> : null}
          </div>
        </div>
      </ImportStepPanel>
      <ConfirmChangeDialog
        open={open}
        onOpenChange={setOpen}
        summary={{ n: summary.total, added: summary.added, changed: summary.changed, removed: summary.removed }}
        removing={removing}
        impactUnknown={poll.impact?.status === 'failed'}
        reason={state.reason}
        onReasonChange={onReasonChange}
        pending={applying}
        conflict={state.conflict}
        error={state.applyError}
        onSubmit={onApply}
        onRecheck={() => {
          setOpen(false);
          onRecheck();
        }}
      />
    </>
  );
}
