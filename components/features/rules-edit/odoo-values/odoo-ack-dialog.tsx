'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
import { dialogDescriptionClasses, dialogFooterClasses, dialogPanelClasses, dialogPositionClasses, dialogTitleClasses } from '@/components/ui/dialog-classes';
import { controlClasses } from '@/components/ui/input';
import type { TrackedOdooField } from '@/lib/odoo-values/tracked-odoo-fields';
import { cn } from '@/lib/ui/cn';
import { ACK_NOTE_MAX, ackOdooValue } from './odoo-value-api';

export interface AckTarget {
  field: TrackedOdooField;
  value: string;
}

interface Props {
  /** The value to mark; null: closed. */
  target: AckTarget | null;
  onClose: () => void;
  /** The server answered: 1 marked it now, 0 someone had marked it before. */
  onDone: (target: AckTarget, result: 0 | 1) => void;
}

/**
 * "Mark as seen" for one new Odoo value: says what will happen (the value leaves the block and the Dashboard banner, no check
 * result changes), takes an optional one-line note, then sends. This box is what guards a mis-click (there is no undo button).
 * A failure stays in the box (the note is kept); the box closes only when the server answered.
 */
export function OdooAckDialog({ target, onClose, onDone }: Props) {
  const t = useTranslations('rulesOdooNotes.seen');
  const tCancel = useTranslations('common.actions');
  const tField = useTranslations('odooValues.fields');
  const errorText = useErrorText();
  const restoreFocus = useRestoreFocus();
  const id = useId();
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!target || pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await ackOdooValue({ ...target, ...(note.trim() !== '' && { note: note.trim() }) });
      setNote('');
      onDone(target, result);
    } catch (e) {
      setError(errorText(e, true) ?? '');
    } finally {
      setPending(false);
    }
  }

  function change(open: boolean) {
    if (open || pending) return;
    setNote('');
    setError(null);
    onClose();
  }

  return (
    <Dialog open={target !== null} onOpenChange={change}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content {...restoreFocus} className={cn(dialogPanelClasses, dialogPositionClasses)}>
          <DialogTitle className={dialogTitleClasses}>{t('title')}</DialogTitle>
          <DialogDescription className={dialogDescriptionClasses}>{t('body')}</DialogDescription>
          <form onSubmit={(e) => void submit(e)} className="mt-4 flex min-w-0 flex-col gap-3">
            {target ? (
              <p className="text-sm font-medium text-foreground wrap-anywhere">
                {t.rich('valueLine', { field: tField(target.field), value: target.value, en: (chunks: ReactNode) => <span lang="en">{chunks}</span> })}
              </p>
            ) : null}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-note`} className="text-sm font-medium text-foreground">{t('noteLabel')}</label>
              <input
                id={`${id}-note`} value={note} maxLength={ACK_NOTE_MAX} onChange={(e) => setNote(e.target.value)} aria-describedby={`${id}-hint`} className={controlClasses}
              />
              <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
                <p id={`${id}-hint`} className="text-pretty">{t('noteHint', { max: String(ACK_NOTE_MAX) })}</p>
                <p aria-live="off" className="num shrink-0">{note.length}/{ACK_NOTE_MAX}</p>
              </div>
            </div>
            {error !== null ? <p role="alert" className="text-sm font-medium text-status-fail wrap-anywhere">{error}</p> : null}
            <div className={cn(dialogFooterClasses, 'mt-3')}>
              <DialogClose asChild>
                <Button variant="secondary" disabled={pending}>{tCancel('cancel')}</Button>
              </DialogClose>
              <Button type="submit" loading={pending}>{t('confirm')}</Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
