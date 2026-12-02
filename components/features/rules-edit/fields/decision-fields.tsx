'use client';

import { BadgeCheck, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import type { DecisionForm } from '../profile/form-primitives';
import { useFieldIssues } from './field-context';
import { TextField } from './text-field';

/** The source "Fill in: me, today" writes: data of the rules, English like the other sources. */
export const DECISION_SOURCE_IN_APP = 'Edited in the app';

interface Defaults {
  /** The name the change is written under in the History. */
  actor: string;
  /** Today in the app's time zone, `YYYY-MM-DD`. */
  today: string;
}
const DefaultsContext = createContext<Defaults>({ actor: '', today: '' });

/** Who "me" is and what "today" is for every decision box below (set once, by the form). */
export function DecisionDefaults({ actor, today, children }: Defaults & { children: ReactNode }) {
  return <DefaultsContext.Provider value={{ actor, today }}>{children}</DefaultsContext.Provider>;
}

interface DecisionFieldsProps {
  /** The schema's path of the decision (`price.decision`, `price.packs[].decision`): its parts are `<path>.decided_by` and so on. */
  template: string;
  value: DecisionForm;
  onChange: (value: DecisionForm) => void;
  /** The part this decision belongs to changed and the decision still says what it said before. */
  changedHint?: boolean;
  className?: string;
}

const isEmpty = (d: DecisionForm): boolean => ![d.by, d.on, d.source, d.note].some((s) => s.trim() !== '');

/**
 * The decision of a value: who settled it, when, on what basis. Folded (the summary says who, or that nobody did); opened
 * by itself when the server complains about one of its parts. Nothing is filled in on its own: "Fill in: me, today" does it
 * when asked (who = the name the History records, today, the source of an edit in the app). All four boxes empty is no decision.
 */
export function DecisionFields({ template, value, onChange, changedHint = false, className }: DecisionFieldsProps) {
  const t = useTranslations('rulesProfileEdit.decision');
  const { actor, today } = useContext(DefaultsContext);
  const [open, setOpen] = useState(false);
  const issues = [useFieldIssues(`${template}.decided_by`), useFieldIssues(`${template}.decided_on`), useFieldIssues(`${template}.source`), useFieldIssues(`${template}.note`)];
  const hasIssue = issues.some((list) => list.length > 0);
  const set = (patch: Partial<DecisionForm>) => onChange({ ...value, ...patch });
  const summary = [value.by, value.on, value.source].filter((s) => s.trim() !== '').join(' · ');
  return (
    <div data-field={template} className={cn('flex min-w-0 flex-col gap-1', className)}>
      <details open={open || hasIssue} onToggle={(e) => setOpen(e.currentTarget.open)} className="min-w-0">
        <summary className={cn(SUMMARY, 'flex-wrap text-xs')}>
          <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
          <span>{t('heading')}</span>
          <span className="flex items-start gap-1 font-normal">
            {isEmpty(value) ? null : <BadgeCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />}
            <span className="wrap-anywhere">{isEmpty(value) ? t('empty') : summary}</span>
          </span>
        </summary>
        <div className="mt-2 flex flex-col gap-3 rounded-xl bg-item-hover p-3">
          <p className="text-xs text-pretty text-muted-foreground">{t('hint')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField data={false} template={`${template}.decided_by`} label={t('by')} value={value.by} onChange={(by) => set({ by })} />
            <TextField data={false} type="date" template={`${template}.decided_on`} label={t('on')} value={value.on} onChange={(on) => set({ on })} />
            <TextField template={`${template}.source`} label={t('source')} value={value.source} onChange={(source) => set({ source })} />
            <TextField template={`${template}.note`} label={t('note')} value={value.note} onChange={(note) => set({ note })} />
          </div>
          <Button variant="secondary" size="sm" className="w-fit" onClick={() => set({ by: actor, on: today, source: DECISION_SOURCE_IN_APP })}>
            {t('fill')}
          </Button>
        </div>
      </details>
      {changedHint && !isEmpty(value) ? <p className="text-xs text-pretty text-muted-foreground">{t('changedHint')}</p> : null}
    </div>
  );
}
