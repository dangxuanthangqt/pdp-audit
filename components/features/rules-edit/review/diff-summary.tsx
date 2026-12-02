'use client';

import { ChevronRight, Minus, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type Ref } from 'react';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { Banner } from '@/components/shell/banner';
import { Button } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import { summarizeDiff } from './diff-view-model';
import type { CheckResult } from './draft-api-types';
import type { ReviewCopy } from './review-copy';
import { UnitDiffDetail } from './unit-diff-detail';

/** Units listed at once; the rest after "Show N more units". */
export const UNITS_SHOWN = 20;
/** Names of deleted product types written in the warning; the full list sits behind a `<details>`. */
const NAMES_IN_WARNING = 5;

interface TileProps {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: string;
}

/** One of the three cards: icon in a pastel disc, the word, the number of UNITS. A card that deletes something turns red. */
function Tile({ label, value, icon: Icon, tone }: TileProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1 rounded-2xl p-3', tone)}>
      <dt className="flex items-center gap-1.5 text-xs font-medium sm:text-sm">
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {label}
      </dt>
      <dd className="num text-2xl font-semibold text-foreground">{formatInteger(value)}</dd>
    </div>
  );
}

interface DiffSummaryProps {
  result: Pick<CheckResult, 'diff' | 'file' | 'rulesVersion'>;
  /** The line "N units change" the focus lands on after the check. */
  focusRef?: Ref<HTMLParagraphElement>;
  onDiscard: () => void;
  discarding: boolean;
  /** The server did not accept the discard: the screen stays and says so. */
  discardFailed: boolean;
  /** Other words for what is written for a file (the profile form's "back to editing"). */
  copy?: Pick<ReviewCopy, 'discard' | 'discardFailed'>;
}

/**
 * Step 3, the change: which file and how much of the rules it covers, the three cards (Added / Changed / Removed, in
 * units), the warning when a full file deletes product types (the riskiest thing this screen does), then the units.
 */
export function DiffSummary({ result, focusRef, onDiscard, discarding, discardFailed, copy }: DiffSummaryProps) {
  const t = useTranslations('rulesEdit');
  const [all, setAll] = useState(false);
  const { diff, file } = result;
  const sum = summarizeDiff(diff);
  const units = all ? diff : diff.slice(0, UNITS_SHOWN);
  const hidden = diff.length - units.length;
  const deletes = file?.scope === 'full' && sum.removedProductTypes.length > 0;
  const names = sum.removedProductTypes.slice(0, NAMES_IN_WARNING).join(', ') + (sum.removedProductTypes.length > NAMES_IN_WARNING ? ', …' : '');
  const removed = sum.removedProductTypes.length;
  return (
    <div className="flex flex-col gap-4">
      <p ref={focusRef} tabIndex={-1} className="text-sm font-medium text-heading outline-hidden">
        {t('check.reviewed', { n: sum.total, shown: formatInteger(sum.total) })}
      </p>
      {file ? (
        <div className="flex flex-col gap-0.5 text-sm text-pretty">
          <p className="text-foreground">
            <span className="font-mono wrap-anywhere">{file.fileName}</span>
            {file.scope ? <> · {t(`file.scope.${file.scope}`)}</> : null}
          </p>
          {file.rulesVersion !== null && file.rulesVersion !== result.rulesVersion ? (
            <p className="text-muted-foreground">{t('file.versions', { file: String(file.rulesVersion), now: String(result.rulesVersion) })}</p>
          ) : null}
        </div>
      ) : null}
      <dl className="grid grid-cols-3 gap-2">
        <Tile label={t('diff.added')} value={sum.added} icon={Plus} tone="bg-status-pass-bg" />
        <Tile label={t('diff.changed')} value={sum.changed} icon={Pencil} tone="bg-item-hover" />
        <Tile label={t('diff.removed')} value={sum.removed} icon={sum.removed > 0 ? Trash2 : Minus} tone={sum.removed > 0 ? 'bg-danger-bg' : 'bg-item-hover'} />
      </dl>
      {deletes ? (
        <Banner variant="warning" title={t('diff.fullRemoves.title', { n: removed, shown: formatInteger(removed) })}>
          {t('diff.fullRemoves.body', { names })}
          {removed > NAMES_IN_WARNING ? (
            <details className="mt-2">
              <summary className={cn(SUMMARY, 'text-xs')}>
                <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
                {t('diff.fullRemoves.all', { n: removed, shown: formatInteger(removed) })}
              </summary>
              <ul lang="en" className="mt-1 flex flex-col gap-0.5 pl-5 font-mono text-xs">
                {sum.removedProductTypes.map((slug) => <li key={slug}>{slug}</li>)}
              </ul>
            </details>
          ) : null}
        </Banner>
      ) : null}
      <ul aria-label={t('diff.listLabel')} className="flex flex-col gap-2">
        {units.map((unit) => <li key={unit.unit}><UnitDiffDetail unit={unit} /></li>)}
      </ul>
      {hidden > 0 ? (
        <Button variant="secondary" size="sm" className="w-fit" onClick={() => setAll(true)}>
          {t('diff.moreUnits', { n: hidden, shown: formatInteger(hidden) })}
        </Button>
      ) : null}
      <div className="flex flex-col items-start gap-2">
        <Button variant="secondary" loading={discarding} onClick={onDiscard}>{copy?.discard ?? t('diff.discard')}</Button>
        {discardFailed ? <p role="alert" className="text-sm font-medium text-pretty text-status-fail">{copy?.discardFailed ?? t('diff.discardFailed')}</p> : null}
      </div>
    </div>
  );
}
