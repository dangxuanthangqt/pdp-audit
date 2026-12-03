'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { CancelJobButton } from '@/components/shell/cancel-job-button';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
import { dialogDescriptionClasses, dialogFooterClasses, dialogPanelClasses, dialogPositionClasses, dialogTitleClasses } from '@/components/ui/dialog-classes';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import { handleOf, jobTypeKey } from '@/lib/ui/job-display';
import { elapsedSeconds, etaSeconds } from '@/lib/ui/job-eta';
import type { ActiveJob } from '@/lib/ui/jobs-ahead';
import { durationParts } from './format';

interface QueueWarningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The jobs the new one would wait behind, running first (jobsAhead). */
  ahead: readonly ActiveJob[];
  /** Name of the job the user is about to queue. */
  label: string;
  /** The clock of the check, so elapsed time and ETA are those of the moment the list was read. */
  nowMs: number;
  onConfirm: () => void;
}

/**
 * Shown before a job is created while others are unfinished: the running job (count, ETA) with a button to cancel it, and how many
 * wait, then Hủy / Xếp hàng. A cancelled running job shows "Đang dừng…" in place of the button (the list here is a snapshot).
 */
export function QueueWarningDialog({ open, onOpenChange, ahead, label, nowMs, onConfirm }: QueueWarningDialogProps) {
  const t = useTranslations('common.job');
  const tActions = useTranslations('common.actions');
  const tDuration = useTranslations('sources.duration');
  const restoreFocus = useRestoreFocus();
  const [cancelledIds, setCancelledIds] = useState<readonly number[]>([]);
  const running = ahead.find((job) => job.status === 'running');
  const stopping = running !== undefined && cancelledIds.includes(running.id);
  const queued = ahead.length - (running ? 1 : 0);
  const duration = (seconds: number) => {
    const { unit, values } = durationParts(seconds);
    return tDuration(unit, values);
  };
  const eta = running ? etaSeconds(running, nowMs) : null;
  const elapsed = running ? elapsedSeconds(running.started_at, nowMs) : null;
  const key = running ? jobTypeKey(running.type) : null;
  const handle = running ? handleOf(running.payload) : null;
  const total = running?.progress_total ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content {...restoreFocus} className={cn(dialogPanelClasses, dialogPositionClasses)}>
          <DialogTitle className={dialogTitleClasses}>{t('queueWarning.title')}</DialogTitle>
          <DialogDescription className={dialogDescriptionClasses}>{running ? t('queueWarning.intro') : t('queueWarning.introQueued')}</DialogDescription>
          {running ? (
            <div className="mt-3 flex items-start justify-between gap-3 rounded-md bg-item-hover px-3 py-2.5 text-sm">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-x-2 font-medium text-heading">
                  <span className="num text-muted-foreground">#{running.id}</span>
                  <span>{key ? t(`type.${key}`) : running.type}</span>
                  {handle ? <span className="font-normal wrap-anywhere text-muted-foreground">{handle}</span> : null}
                </p>
                <p className="num flex flex-wrap gap-x-3 text-muted-foreground">
                  <span>
                    {stopping
                      ? t('stopping')
                      : total !== null && total > 0
                        ? t('progressText', { status: t('status.running'), current: formatInteger(running.progress_current), total: formatInteger(total) })
                        : t('status.running')}
                  </span>
                  {elapsed !== null && !stopping ? <span>{t('strip.elapsed', { duration: duration(elapsed) })}</span> : null}
                  {eta !== null && !stopping ? <span>{t('strip.eta', { duration: duration(eta) })}</span> : null}
                </p>
              </div>
              {stopping ? null : <CancelJobButton job={running} onCancelled={(job) => setCancelledIds((ids) => [...ids, job.id])} className="shrink-0" />}
            </div>
          ) : null}
          {queued > 0 ? <p className="mt-3 text-sm/6 text-muted-foreground">{t(running ? 'queueWarning.queuedAhead' : 'queueWarning.queuedOnly', { n: queued, shown: formatInteger(queued) })}</p> : null}
          <p className="mt-3 text-sm/6 text-heading">{t('queueWarning.after', { label })}</p>
          <div className={dialogFooterClasses}>
            <DialogClose asChild>
              <Button variant="secondary">{tActions('cancel')}</Button>
            </DialogClose>
            <Button onClick={onConfirm}>{t('queueWarning.confirm')}</Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
