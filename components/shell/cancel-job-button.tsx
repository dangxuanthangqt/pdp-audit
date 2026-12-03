'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { cancelJob } from '@/components/features/shared/cancel-job-client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
import { dialogDescriptionClasses, dialogFooterClasses, dialogPanelClasses, dialogPositionClasses, dialogTitleClasses } from '@/components/ui/dialog-classes';
import { keepModalOpenForToasts, useToast } from '@/components/ui/toast';
import { canCancelJob } from '@/lib/jobs/cancellable';
import { cn } from '@/lib/ui/cn';
import { handleOf, jobTypeKey } from '@/lib/ui/job-display';
import { JOBS_CHANGED_EVENT } from '@/lib/ui/jobs-ahead';

/** What the button needs of a job: enough to decide whether it can be cancelled and to name it in the confirmation. */
export interface CancellableJob {
  id: number;
  type: string;
  status: string;
  payload: unknown;
}

interface CancelJobButtonProps<T extends CancellableJob> {
  job: T;
  /** Called once the server cancelled the job (the job as it was when the button was pressed). */
  onCancelled?: (job: T) => void;
  className?: string;
}

/**
 * "Huỷ lần chạy" for one unfinished job. Nothing is drawn when the job cannot be cancelled (canCancelJob: a running
 * odoo-load, image-import... has no button). A waiting job is cancelled at once; a running one asks first, with "keep it
 * running" as the first (default-focused) choice, because a scan can take an hour. The button is locked while the call is in
 * flight (no double press). After the call the jobs list is re-read (JOBS_CHANGED_EVENT); a refusal (already finished) or a failure shows a toast.
 */
export function CancelJobButton<T extends CancellableJob>({ job, onCancelled, className }: CancelJobButtonProps<T>) {
  const t = useTranslations('common.job');
  const { toast } = useToast();
  const restoreFocus = useRestoreFocus();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false); // setBusy is async: a very fast double click would otherwise send two requests
  if (!canCancelJob(job)) return null;

  const id = String(job.id);
  const key = jobTypeKey(job.type);
  const handle = handleOf(job.payload);
  const name = `${key ? t(`type.${key}`) : job.type}${handle ? ` ${handle}` : ''}`;

  async function run() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const outcome = await cancelJob(job.id);
    inFlight.current = false;
    setBusy(false);
    setConfirming(false);
    window.dispatchEvent(new Event(JOBS_CHANGED_EVENT));
    if (outcome.ok) onCancelled?.(job);
    else if (outcome.reason === 'ended') toast({ title: t('cancel.alreadyEnded', { id }), variant: 'info' });
    else toast({ title: t('cancel.failed', { id }), variant: 'error' });
  }

  return (
    <>
      <Button
        variant="warning"
        size="sm"
        className={className}
        loading={busy && !confirming}
        disabled={busy}
        aria-label={t('cancel.buttonLabel', { id })}
        onClick={() => (job.status === 'running' ? setConfirming(true) : void run())}
      >
        {t('cancel.button')}
      </Button>
      {confirming ? (
        <Dialog open onOpenChange={(open) => !open && !busy && setConfirming(false)}>
          <DialogPrimitive.Portal>
            <DialogOverlay />
            <DialogPrimitive.Content {...restoreFocus} onInteractOutside={keepModalOpenForToasts} className={cn(dialogPanelClasses, dialogPositionClasses)}>
              <DialogTitle className={dialogTitleClasses}>{t('cancel.confirmTitle', { id })}</DialogTitle>
              <DialogDescription className={dialogDescriptionClasses}>{t('cancel.confirmBody', { name })}</DialogDescription>
              <div className={dialogFooterClasses}>
                <DialogClose asChild>
                  <Button variant="secondary" disabled={busy}>{t('cancel.keep')}</Button>
                </DialogClose>
                <Button variant="destructive" loading={busy} onClick={() => void run()}>{t('cancel.confirmYes')}</Button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </Dialog>
      ) : null}
    </>
  );
}
