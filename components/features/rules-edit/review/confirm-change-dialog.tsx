'use client';

import { AlertTriangle, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
import { dialogDescriptionClasses, dialogFooterClasses, dialogPanelClasses, dialogPositionClasses, dialogTitleClasses } from '@/components/ui/dialog-classes';
import { keepModalOpenForToasts } from '@/components/ui/toast';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { ApplyProblem } from './apply-error-text';
import { ReasonField, REASON_MAX } from './reason-field';
import type { ReviewCopy } from './review-copy';

export interface ConfirmChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: { n: number; added: number; changed: number; removed: number };
  /** Product types a full file deletes (0: none). */
  removing: number;
  /** The effect on products could not be worked out. */
  impactUnknown: boolean;
  /** Owned by the caller, so a conflict and a re-check keep what was typed. */
  reason: string;
  onReasonChange: (reason: string) => void;
  /** Sending: the button is busy and nothing closes the dialog. */
  pending: boolean;
  /** The rules moved while the person read: the dialog says so and offers the re-check. */
  conflict: boolean;
  error: ApplyProblem | null;
  onSubmit: (reason: string) => void;
  onRecheck: () => void;
  /** Other words for what is written for a file (the profile form's own). */
  copy?: ReviewCopy;
}

/**
 * The last step: why. Applying writes one change into the History with this reason, so it cannot be empty (said in the
 * dialog, not by a locked button); a refusal of the server is told here too, never in a toast; a conflict turns the
 * dialog into its explanation. Same box as every modal of the app (dialog-classes.ts). The focus opens in the reason.
 */
export function ConfirmChangeDialog(props: ConfirmChangeDialogProps) {
  const { open, onOpenChange, summary, removing, impactUnknown, reason, onReasonChange, pending, conflict, error, onSubmit, onRecheck, copy } = props;
  const t = useTranslations('rulesEdit');
  const tActions = useTranslations('common.actions');
  const restoreFocus = useRestoreFocus();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [complained, setComplained] = useState(false);
  const empty = reason.trim() === '';

  function submit() {
    if (empty) {
      setComplained(true);
      fieldRef.current?.focus();
      return;
    }
    onSubmit(reason.trim());
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content
          onOpenAutoFocus={(event) => {
            restoreFocus.onOpenAutoFocus();
            if (fieldRef.current) {
              event.preventDefault();
              fieldRef.current.focus();
            }
          }}
          onCloseAutoFocus={restoreFocus.onCloseAutoFocus}
          onInteractOutside={keepModalOpenForToasts}
          className={cn(dialogPanelClasses, dialogPositionClasses, 'max-h-[calc(100dvh-2rem)] overflow-y-auto')}
        >
          {conflict ? (
            <>
              <DialogTitle className={cn(dialogTitleClasses, 'flex items-center gap-2')}>
                <AlertTriangle aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                {copy?.conflictTitle ?? t('confirm.conflict.title')}
              </DialogTitle>
              <DialogDescription className={dialogDescriptionClasses}>{copy?.conflictBody ?? t('confirm.conflict.body')}</DialogDescription>
              <div className={dialogFooterClasses}>
                <DialogClose asChild>
                  <Button variant="secondary">{tActions('close')}</Button>
                </DialogClose>
                <Button onClick={onRecheck}>{copy?.conflictAction ?? t('impact.recheck')}</Button>
              </div>
            </>
          ) : (
            <>
              <DialogTitle className={dialogTitleClasses}>{copy?.title ?? t('confirm.title')}</DialogTitle>
              <DialogDescription className={dialogDescriptionClasses}>
                {t('confirm.summary', {
                  n: summary.n, shown: formatInteger(summary.n), added: formatInteger(summary.added), changed: formatInteger(summary.changed), removed: formatInteger(summary.removed),
                })}
              </DialogDescription>
              {removing > 0 ? (
                <p className="mt-3 flex items-start gap-2 text-sm font-medium text-danger">
                  <Trash2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {copy?.removingTitle ?? t('diff.fullRemoves.title', { n: removing, shown: formatInteger(removing) })}
                </p>
              ) : null}
              {impactUnknown ? <p className="mt-3 text-sm text-pretty text-muted-foreground">{t('confirm.impactUnknown')}</p> : null}
              <ReasonField value={reason} onChange={(next) => { setComplained(false); onReasonChange(next); }} invalid={complained && empty} fieldRef={fieldRef} copy={copy} />
              {error ? (
                <p role="alert" className="mt-3 text-sm font-medium text-pretty text-status-fail">
                  {'key' in error ? (copy?.applyErrors?.[error.key] ?? t(`confirm.error.${error.key}`, { max: String(REASON_MAX) })) : error.text}
                </p>
              ) : null}
              <div className={dialogFooterClasses}>
                <DialogClose asChild>
                  <Button variant="secondary" disabled={pending}>{tActions('cancel')}</Button>
                </DialogClose>
                <Button variant={removing > 0 ? 'destructive' : 'default'} loading={pending} onClick={submit}>
                  {removing > 0 ? (copy?.applyRemovingLabel ?? t('confirm.applyRemoving', { n: removing, shown: formatInteger(removing) })) : (copy?.applyLabel ?? t('confirm.apply'))}
                </Button>
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
