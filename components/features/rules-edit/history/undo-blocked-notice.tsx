'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { historyFilterHref, undoHref } from '@/components/features/rules-reports/rule-links';
import { useChangeSourceLabel } from '@/components/features/rules-reports/use-change-source-label';
import { formatTimestamp } from '@/components/features/shared/format';
import { buttonVariants } from '@/components/ui/button';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import { IssueList } from '../review/issue-list';
import { allUndoable, UNDOABLE_SOURCES, type BlockingSet, type Refusal } from './undo-refusal';

type Told = Exclude<Refusal, { kind: 'failed' }>;
/** Unit names listed before "and N more units". */
const NAMES_SHOWN = 5;

const en = (chunks: ReactNode) => <span lang="en" className="font-mono text-xs wrap-anywhere">{chunks}</span>;

function Units({ units }: { units: readonly string[] }) {
  const t = useTranslations('rulesUndo.blocked');
  const more = units.length - NAMES_SHOWN;
  return (
    <span className="text-xs text-muted-foreground">
      {units.slice(0, NAMES_SHOWN).map((u, i) => <span key={u}>{i > 0 ? ', ' : ''}{en(u)}</span>)}
      {more > 0 ? ` ${t('more', { n: more, shown: formatInteger(more) })}` : null}
    </span>
  );
}

function BlockingList({ sets }: { sets: readonly BlockingSet[] }) {
  const t = useTranslations('rulesUndo.blocked');
  const label = useChangeSourceLabel();
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {sets.map((s) => (
        <li key={s.id} className="flex flex-col items-start gap-1.5 rounded-xl bg-surface p-3">
          <span className="text-sm text-pretty text-foreground">{t.rich('item', { id: String(s.id), source: label(s.source), actor: s.actor, at: formatTimestamp(s.at), en })}</span>
          <Units units={s.units} />
          <span className="flex flex-wrap gap-2">
            <Link href={historyFilterHref({ set: s.id })} className={LINK_CHIP}>{t('open', { id: String(s.id) })}</Link>
            {UNDOABLE_SOURCES.includes(s.source) ? <Link href={undoHref(s.id)} className={LINK_CHIP}>{t('undo', { id: String(s.id) })}</Link> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Translate = ReturnType<typeof useTranslations<'rulesUndo'>>;
/** Each reason has its own title: "not yet" only fits what a later undo can clear (blocked). */
const TITLES: Record<Told['kind'], (t: Translate, id: string) => string> = {
  blocked: (t, id) => t('blocked.title', { id }),
  drift: (t, id) => t('refusal.title.drift', { id }),
  notPossible: (t, id) => t('refusal.title.notPossible', { id }),
  alreadyUndone: (t, id) => t('refusal.title.alreadyUndone', { id }),
  invalid: (t, id) => t('invalid.title', { id }),
  nothing: (t) => t('nothing.title'),
};

function names(units: readonly string[]): string {
  return units.slice(0, NAMES_SHOWN).join(', ') + (units.length > NAMES_SHOWN ? ', …' : '');
}

/**
 * The words of one refusal: a title that takes the focus when it appears (a refusal comes after the page opened, so the
 * person must not have to look for it), what stands in the way, and the way on ("Back to History" always). Not a toast and
 * not an alert: it stays on screen, and the title is what a screen reader lands on.
 */
export function UndoRefusalNotice({ id, refusal, autoFocus }: { id: number; refusal: Told; autoFocus: boolean }) {
  const t = useTranslations('rulesUndo');
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (autoFocus) heading.current?.focus();
  }, [autoFocus, refusal]);
  const key = String(id);
  const title = TITLES[refusal.kind](t, key);
  let body: ReactNode;
  switch (refusal.kind) {
    case 'blocked': {
      const units = [...new Set(refusal.sets.flatMap((s) => s.units))];
      body = (
        <>
          <p className="text-sm text-pretty">{t('blocked.body', { id: key, units: units.length, unitsShown: formatInteger(units.length) })}</p>
          <BlockingList sets={refusal.sets} />
          <p className="text-sm text-pretty">{allUndoable(refusal.sets) ? t('blocked.next') : t('blocked.manual', { id: key })}</p>
        </>
      );
      break;
    }
    case 'drift':
      body = <p className="text-sm text-pretty">{t('drift', { id: key, units: names(refusal.units) })}</p>;
      break;
    case 'notPossible':
      body = <p className="text-sm text-pretty">{t('notPossible')}</p>;
      break;
    case 'alreadyUndone':
      body = (
        <p className="flex flex-wrap items-center gap-2 text-sm text-pretty">
          {t('alreadyUndone', { id: String(refusal.by) })}
          <Link href={historyFilterHref({ set: refusal.by })} className={LINK_CHIP}>{t('blocked.open', { id: String(refusal.by) })}</Link>
        </p>
      );
      break;
    case 'invalid':
      body = (
        <>
          <p className="text-sm text-pretty">{t('invalid.body', { id: key })}</p>
          <IssueList errors={refusal.issues} warnings={[]} />
        </>
      );
      break;
    case 'nothing':
      body = <p className="text-sm text-pretty">{t('nothing.body', { id: key })}</p>;
      break;
  }
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-card border border-status-manual/25 bg-status-manual-bg p-4 sm:p-5">
      <h2 id={titleId} ref={heading} tabIndex={-1} className="text-lg font-semibold text-wrap text-heading outline-hidden">{title}</h2>
      {body}
      <div>
        <Link href={historyFilterHref({ set: id })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          <ArrowLeft aria-hidden="true" />
          {t('done.toHistory')}
        </Link>
      </div>
    </section>
  );
}
