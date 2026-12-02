'use client';

import { ChevronRight, Minus, Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { Button } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import { DiffValueCell } from './diff-value-cell';
import type { UnitDiff } from './draft-api-types';

/** Leaves drawn at once in one unit; the rest after "Show N more changes". */
export const LEAVES_SHOWN = 50;

const CHANGE_VIEW = {
  added: { icon: Plus, tone: 'bg-status-pass-bg text-status-pass' },
  changed: { icon: Pencil, tone: 'bg-item-hover text-foreground' },
  removed: { icon: Minus, tone: 'bg-danger-bg text-danger' },
} as const;

/** Icon + word + tone for Added / Changed / Removed: never colour alone. */
export function ChangeChip({ change }: { change: UnitDiff['change'] }) {
  const t = useTranslations('rulesEdit.diff');
  const { icon: Icon, tone } = CHANGE_VIEW[change];
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-foreground/5 ring-inset', tone)}>
      <Icon aria-hidden="true" className="size-3.5" />
      {t(change)}
    </span>
  );
}

const CELL_LABEL = 'text-xs font-medium text-muted-foreground sm:sr-only';

/**
 * One changed unit: its name, what it is, how it changes and how many places change; opened, each place with its old and
 * new value (side by side from `sm`, stacked below). A unit added or removed as a whole is one place with an empty path.
 */
export function UnitDiffDetail({ unit }: { unit: UnitDiff }) {
  const t = useTranslations('rulesEdit.diff');
  const tRules = useTranslations('rules');
  const [all, setAll] = useState(false);
  const leaves = all ? unit.leaves : unit.leaves.slice(0, LEAVES_SHOWN);
  const hidden = unit.leaves.length - leaves.length;
  const kind = unit.unit.startsWith('product-types/') ? 'productType' : 'shared';
  return (
    <details className="rounded-xl border border-border px-3 py-2">
      <summary className={cn(SUMMARY, 'flex-wrap text-foreground')}>
        <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
        <span lang="en" className="font-mono text-xs wrap-anywhere">{unit.unit}</span>
        <span className="rounded-full bg-item-hover px-2 py-0.5 text-xs font-medium text-muted-foreground">{t(`kind.${kind}`)}</span>
        <ChangeChip change={unit.change} />
        <span className="text-xs font-normal text-muted-foreground">{t('leaves', { n: unit.leaves.length, shown: formatInteger(unit.leaves.length) })}</span>
      </summary>
      <div role="group" aria-label={t('leavesLabel', { unit: unit.unit })} className="mt-3 flex flex-col gap-3">
        <div aria-hidden="true" className="hidden gap-3 border-b border-border pb-1 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,1fr)]">
          <span>{tRules('history.leafColumns.path')}</span>
          <span>{tRules('history.leafColumns.old')}</span>
          <span>{tRules('history.leafColumns.new')}</span>
        </div>
        <ul className="flex flex-col gap-4 sm:gap-3">
          {leaves.map((leaf, i) => (
            <li key={`${leaf.path}-${i}`} className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-3">
              <div className="min-w-0">
                <span className={cn(CELL_LABEL, 'block sm:hidden')}>{tRules('history.leafColumns.path')}</span>
                {leaf.path ? <span lang="en" className="font-mono text-xs wrap-anywhere">{leaf.path}</span> : <span className="text-sm text-muted-foreground">{tRules('recent.wholeUnit')}</span>}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className={CELL_LABEL}>{tRules('history.leafColumns.old')}</span>
                <DiffValueCell value={leaf.old} label={tRules('history.oldValueLabel', { unit: unit.unit, path: leaf.path })} />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className={CELL_LABEL}>{tRules('history.leafColumns.new')}</span>
                <DiffValueCell value={leaf.new} label={tRules('history.newValueLabel', { unit: unit.unit, path: leaf.path })} />
              </div>
            </li>
          ))}
        </ul>
        {hidden > 0 ? (
          <Button variant="secondary" size="sm" className="w-fit" onClick={() => setAll(true)}>
            {t('moreLeaves', { n: hidden, shown: formatInteger(hidden) })}
          </Button>
        ) : null}
      </div>
    </details>
  );
}
