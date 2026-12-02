'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { Button } from '@/components/ui/button';
import { controlClasses } from '@/components/ui/input';
import type { Decision } from '@/lib/rules/decision-schema';
import { cn } from '@/lib/ui/cn';
import { DecisionFields } from '../fields/decision-fields';
import { decisionToForm, decisionToValue, type DecisionForm } from '../profile/form-primitives';
import { CATALOG_NOTE_MAX, deleteCatalogNote, saveCatalogNote } from './catalog-note-api';

interface Props {
  ruleId: string;
  /** The note as it is now (null: none yet). */
  initial: { note: string; decision: Decision | null } | null;
  /** The editor closed: saved or deleted (the page refreshes), or cancelled. */
  onClose: (result: 'saved' | 'deleted' | 'cancelled') => void;
}

/** Does the decision follow the server's rule: nothing, or at least who decided and the source? */
const decisionIsComplete = (d: DecisionForm): boolean => decisionToValue(d) === undefined || (d.by.trim() !== '' && d.source.trim() !== '');

/**
 * The editor of a catalog note, in place in the card: a multi-line box with a counter, the decision folded below it (who, when,
 * source), Save / Cancel / Delete (only when a note exists; it asks first). The rule of the decision is checked here as the server
 * checks it, so nothing is sent for a half-filled one. A failure stays in the editor, in an alert; what was typed is kept.
 */
export function CatalogNoteEditor({ ruleId, initial, onClose }: Props) {
  const t = useTranslations('rulesOdooNotes.note');
  const tCancel = useTranslations('common.actions');
  const errorText = useErrorText();
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState(initial?.note ?? '');
  const [decision, setDecision] = useState<DecisionForm>(() => decisionToForm(initial?.decision ?? undefined));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => box.current?.focus(), []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (note.trim() === '') return void setError(t('needed'));
    if (!decisionIsComplete(decision)) return void setError(t('decisionIncomplete'));
    setPending(true);
    setError(null);
    try {
      const value = decisionToValue(decision);
      await saveCatalogNote(ruleId, { note: note.trim(), ...(value && { decision: value }) });
      onClose('saved');
    } catch (e) {
      setError(errorText(e, true) ?? '');
      setPending(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="mt-2 flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-note`} className="text-sm font-medium text-foreground">{t('label')}</label>
        <textarea
          id={`${id}-note`} ref={box} value={note} maxLength={CATALOG_NOTE_MAX} onChange={(e) => setNote(e.target.value)} aria-describedby={`${id}-hint`}
          aria-invalid={error !== null && note.trim() === '' ? true : undefined} className={cn(controlClasses, 'h-auto min-h-24 resize-y py-2 md:h-auto')}
        />
        <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
          <p id={`${id}-hint`} className="text-pretty">{t('hint')}</p>
          <p aria-live="off" className="num shrink-0">{note.length}/{CATALOG_NOTE_MAX}</p>
        </div>
      </div>
      <DecisionFields template="decision" value={decision} onChange={setDecision} />
      {error !== null ? <p role="alert" className="text-sm font-medium text-status-fail wrap-anywhere">{error}</p> : null}
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Button type="submit" loading={pending}>{t('save')}</Button>
        <Button variant="secondary" disabled={pending} onClick={() => onClose('cancelled')}>{tCancel('cancel')}</Button>
        {initial ? <Button variant="destructive" disabled={pending} onClick={() => setAsking(true)} className="sm:ml-auto">{t('delete')}</Button> : null}
      </div>
      <ConfirmDialog
        open={asking} onOpenChange={setAsking} title={t('deleteTitle')} description={t('deleteBody', { id: ruleId })} confirmLabel={t('delete')}
        onConfirm={async () => {
          await deleteCatalogNote(ruleId);
          onClose('deleted');
        }}
      />
    </form>
  );
}
