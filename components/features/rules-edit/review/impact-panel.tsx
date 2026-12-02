'use client';

import { ArrowUpRight, Clock, Loader2, MinusCircle } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Fragment, useState } from 'react';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { Banner } from '@/components/shell/banner';
import { StatusBadge } from '@/components/status/status-badge';
import { Button } from '@/components/ui/button';
import { LINK_CHIP_EXTERNAL, LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import { MISSING, type ImpactExample, type ImpactTransition } from '@/lib/rules/edit/impact-summary';
import { cn } from '@/lib/ui/cn';
import { STATUS_META } from '@/lib/ui/status-meta';
import type { ImpactView } from './draft-api-types';
import type { ReviewCopy } from './review-copy';
import { EXAMPLES_SHOWN, impactFailedKey, impactRows, NOT_MEASURED_CODE, SLOW_AFTER_MS, summaryView, type SummaryView } from './impact-view-model';
import { useWaitedLong } from './use-waited-long';

const TD = 'border-b border-border px-3 py-2 align-top';

/** A status of the table: the badge of the app, or a neutral pill for an item the new rules no longer produce. */
function StatusPill({ status }: { status: string }) {
  const t = useTranslations('rulesEdit.impact');
  if (status !== MISSING) return <StatusBadge status={status} size="sm" />;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-foreground/5 ring-inset', STATUS_META.SKIPPED.tone)}>
      <MinusCircle aria-hidden="true" className="size-3.5" />
      {t('missing')}
    </span>
  );
}

function Example({ example }: { example: ImpactExample }) {
  const t = useTranslations('rulesEdit.impact');
  const name = example.title ?? example.sku ?? example.handle;
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-2">
      <Link href={`/products/${encodeURIComponent(example.handle)}`} target="_blank" rel="noreferrer" title={name} className={cn(LINK_CHIP_NAME, LINK_CHIP_EXTERNAL)}>
        <span className="min-w-0 truncate">{name}</span>
        <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
      </Link>
      {example.done ? <span className="text-xs text-muted-foreground">{t('doneTag')}</span> : null}
    </li>
  );
}

/** One status change: its row, and under it the first examples (the others after "Show N more products"). */
function TransitionRows({ row }: { row: ImpactTransition }) {
  const t = useTranslations('rulesEdit.impact');
  const [all, setAll] = useState(false);
  const shown = all ? row.examples : row.examples.slice(0, EXAMPLES_SHOWN);
  const hidden = row.examples.length - shown.length;
  return (
    <Fragment>
      <tr>
        <th scope="row" className={cn(TD, 'text-left font-normal')}><span lang="en" className="font-mono text-xs wrap-anywhere">{row.item}</span></th>
        <td className={TD}><StatusPill status={row.from} /></td>
        <td className={TD}><StatusPill status={row.to} /></td>
        <td className={cn(TD, 'num text-right')}>{formatInteger(row.count)}</td>
      </tr>
      <tr>
        <td colSpan={4} className="border-b border-border px-3 pt-0 pb-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{t('examples')}</span>
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5">{shown.map((e) => <Example key={e.handle} example={e} />)}</ul>
            {hidden > 0 ? (
              <Button variant="ghost" size="sm" className="w-fit" onClick={() => setAll(true)}>
                {t('moreExamples', { n: hidden, shown: formatInteger(hidden) })}
              </Button>
            ) : null}
          </div>
        </td>
      </tr>
    </Fragment>
  );
}

function ImpactTable({ view }: { view: SummaryView }) {
  const t = useTranslations('rulesEdit.impact');
  const [all, setAll] = useState(false);
  const { shown, hidden } = impactRows(view, all);
  return (
    <div className="flex flex-col gap-2">
      <ScrollFadeRegion label={t('tableLabel')}>
        <table className="w-full min-w-[30rem] border-collapse text-sm">
          <thead>
            <tr>
              <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('columns.item')}</th>
              <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('columns.from')}</th>
              <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('columns.to')}</th>
              <th scope="col" className={cn(TABLE_TH, 'text-right')}>{t('columns.products')}</th>
            </tr>
          </thead>
          <tbody>{shown.map((row) => <TransitionRows key={`${row.item}|${row.from}|${row.to}`} row={row} />)}</tbody>
        </table>
      </ScrollFadeRegion>
      {hidden > 0 ? (
        <Button variant="secondary" size="sm" className="w-fit" onClick={() => setAll(true)}>
          {t('moreRows', { n: hidden, shown: formatInteger(hidden) })}
        </Button>
      ) : null}
    </div>
  );
}

interface ImpactPanelProps {
  /** null until the first answer (it reads as waiting). */
  impact: ImpactView | null;
  /** The last ask did not get through; the next is already planned. */
  retrying: boolean;
  onRecheck: () => void;
  rechecking: boolean;
  /** Other words for what is written for a file. */
  copy?: Pick<ReviewCopy, 'recheck' | 'slowBody' | 'impactCodes'>;
}

/**
 * Step 3, the effect on products (phase 03 worked it out in the background): one calm status line while it waits or runs
 * (its text only changes when the state changes, so a screen reader is not told at every ask), the table of status changes
 * when done, and a notice with the way out when the rules moved on (stale) or the number could not be worked out (failed).
 */
export function ImpactPanel({ impact, retrying, onRecheck, rechecking, copy }: ImpactPanelProps) {
  const t = useTranslations('rulesEdit.impact');
  const waiting = impact === null || impact.status === 'queued' || impact.status === 'running';
  const slow = useWaitedLong(waiting, SLOW_AFTER_MS);
  const recheck = (
    <Button variant="secondary" size="sm" loading={rechecking} onClick={onRecheck}>{copy?.recheck ?? t('recheck')}</Button>
  );
  const heading = <h3 className="text-sm font-semibold text-heading">{t('heading')}</h3>;

  if (impact?.status === 'stale') {
    return <section className="flex flex-col gap-3">{heading}<Banner variant="info" title={t('stale.title')} action={recheck}>{t('stale.body')}</Banner></section>;
  }
  if (impact?.status === 'failed') {
    const notMeasured = impact.code === NOT_MEASURED_CODE;
    const key = impactFailedKey(impact.code);
    return (
      <section className="flex flex-col gap-3">
        {heading}
        <Banner variant={notMeasured ? 'info' : 'error'} title={notMeasured ? t('notMeasured.title') : t('failed.title')} action={recheck}>
          {key ? (copy?.impactCodes?.[impact.code as keyof NonNullable<typeof copy.impactCodes>] ?? t(key)) : t('failed.body')}
        </Banner>
      </section>
    );
  }

  const done = impact?.status === 'done' ? summaryView(impact.summary) : null;
  const running = impact?.status === 'running';
  const Icon = running ? Loader2 : Clock;
  return (
    <section className="flex flex-col gap-3">
      {heading}
      <div role="status" aria-live="polite" className="flex min-h-6 flex-col gap-1 text-sm">
        {done ? (
          <p className="font-medium text-foreground">
            {done.none ? t('none', { n: done.total, shown: formatInteger(done.total) }) : t('some', { changed: done.changed, changedShown: formatInteger(done.changed), totalShown: formatInteger(done.total) })}
          </p>
        ) : (
          <p className="flex items-start gap-2 text-muted-foreground">
            <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', running && 'animate-spin motion-reduce:animate-none')} />
            <span>{running ? t('running') : t('queued')}</span>
          </p>
        )}
        {retrying && !done ? <p className="text-muted-foreground">{t('retrying')}</p> : null}
      </div>
      {slow ? <Banner variant="info" title={t('slow.title')} action={recheck}>{copy?.slowBody ?? t('slow.body')}</Banner> : null}
      {done ? (
        <>
          {done.doneAffected > 0 ? <p className="text-sm text-pretty text-muted-foreground">{t('doneAffected', { n: done.doneAffected, shown: formatInteger(done.doneAffected) })}</p> : null}
          <p className="text-xs text-pretty text-muted-foreground">{t('basis')}</p>
          {done.none ? null : <ImpactTable view={done} />}
        </>
      ) : null}
    </section>
  );
}
