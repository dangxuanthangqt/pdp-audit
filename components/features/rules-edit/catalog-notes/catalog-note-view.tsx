'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { DecisionLabel } from '@/components/features/rules-reports/decision-label';
import { Button } from '@/components/ui/button';
import type { Decision } from '@/lib/rules/decision-schema';
import { DecisionDefaults } from '../fields/decision-fields';
import { CatalogNoteEditor } from './catalog-note-editor';

export interface CatalogNoteData {
  note: string;
  decision: Decision | null;
  updatedAt: string;
  updatedBy: string;
}

interface Props {
  ruleId: string;
  /** The note of this rule; null: none. */
  note: CatalogNoteData | null;
  /** The notes could not be read: one line instead of the block's content, the rest of the card is fine. */
  unreadable: boolean;
  /** Who "me" is and what "today" is for the decision box. */
  actor: string;
  today: string;
}

/**
 * "Your note" at the foot of a catalog rule's card: the note (kept as typed, line breaks too), the decision that goes with it and
 * who wrote it when, or "No note yet", with the button to add or edit it. The editor opens in place. After a save or delete the
 * page is refreshed, a status line says what happened and the focus returns to the button. This is not the developer's decision
 * of the rule (that one comes from the catalog file and is shown apart).
 */
export function CatalogNoteView({ ruleId, note, unreadable, actor, today }: Props) {
  const t = useTranslations('rulesOdooNotes.note');
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState('');
  const buttonBox = useRef<HTMLDivElement>(null);
  const wasEditing = useRef(false);

  useEffect(() => {
    if (wasEditing.current && !editing) buttonBox.current?.querySelector('button')?.focus();
    wasEditing.current = editing;
  }, [editing]);

  function closed(result: 'saved' | 'deleted' | 'cancelled') {
    setEditing(false);
    if (result === 'cancelled') return;
    setStatus(t(result));
    startTransition(() => router.refresh());
  }

  const headingId = `${ruleId}-note-heading`;
  return (
    <section aria-labelledby={headingId} className="mt-1 flex min-w-0 flex-col gap-1.5 rounded-xl bg-item-hover p-3">
      <h4 id={headingId} className="text-sm font-semibold text-heading">{t('heading')}</h4>
      <p role="status" className="text-sm text-foreground empty:hidden">{status}</p>
      {unreadable ? (
        <p className="text-sm text-muted-foreground">{t('unreadable')}</p>
      ) : editing ? (
        <DecisionDefaults actor={actor} today={today}>
          <CatalogNoteEditor ruleId={ruleId} initial={note ? { note: note.note, decision: note.decision } : null} onClose={closed} />
        </DecisionDefaults>
      ) : (
        <>
          {note ? (
            <>
              <p className="text-sm whitespace-pre-line wrap-anywhere">{note.note}</p>
              <DecisionLabel decision={note.decision} />
              <p className="text-xs text-muted-foreground">{t('updated', { date: note.updatedAt.slice(0, 10), name: note.updatedBy })}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t('empty')}</p>
          )}
          <div ref={buttonBox} className="w-fit">
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)} aria-label={t(note ? 'editLabel' : 'addLabel', { id: ruleId })}>
              {t(note ? 'edit' : 'add')}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
