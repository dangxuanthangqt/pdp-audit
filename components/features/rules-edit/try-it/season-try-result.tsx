'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { formatInteger } from '@/i18n/format-integer';
import type { OccasionRow } from '../shared-units/seasons-model';
import { RefreshedNote } from './refreshed-note';
import { trySeasons, type SeasonTryAnswer } from './try-api-client';
import { TryBlock } from './try-button';
import { useTryIt } from './use-try-it';

const typed = (rows: readonly { text: string }[]) => rows.map((r) => r.text.trim()).filter((w) => w !== '');

/** The occasion's keywords as the route takes them, and the other named occasions (the ones that may claim the same collections). */
export function seasonTryBody(row: OccasionRow, all: readonly OccasionRow[]) {
  return {
    occasion: { keywords: typed(row.keywords.rows), exclude_keywords: typed(row.excludeKeywords.rows) },
    others: all.filter((o) => o.rid !== row.rid && o.occasion.trim() !== '').map((o) => ({ name: o.occasion.trim(), keywords: typed(o.keywords.rows), exclude_keywords: typed(o.excludeKeywords.rows) })),
  };
}

/** A keyword this broad claims most collections: the answer says so. */
const BROAD_FROM = 20;

function Answer({ answer }: { answer: SeasonTryAnswer }) {
  const t = useTranslations('rulesTry.seasons');
  const n = answer.total;
  return (
    <>
      <p className="font-medium text-foreground">{n === 0 ? t('none') : t('some', { n, shown: formatInteger(n) })}</p>
      {answer.matched.length > 0 ? (
        <ul aria-label={t('listLabel')} className="flex max-h-72 flex-col gap-1 overflow-auto text-foreground">
          {answer.matched.map((c) => {
            const others = answer.alsoClaimedBy[c.handle];
            return (
              <li key={c.handle} className="min-w-0 [overflow-wrap:anywhere]">
                {c.title} <span className="text-muted-foreground">({c.handle})</span>
                {others ? <span className="text-muted-foreground"> · {t('alsoIn', { names: others.join(', ') })}</span> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {n > answer.matched.length ? <p className="text-xs text-muted-foreground">{t('capped', { shown: formatInteger(answer.matched.length), total: formatInteger(n) })}</p> : null}
      {n >= BROAD_FROM ? <p className="text-xs text-muted-foreground">{t('broad')}</p> : null}
      <RefreshedNote at={answer.collectionsRefreshedAt} />
    </>
  );
}

/** "Try this occasion": which collections its keywords put in it, and which other occasions claim the same ones. */
export function SeasonTryResult({ row, all }: { row: OccasionRow; all: readonly OccasionRow[] }) {
  const t = useTranslations('rulesTry.seasons');
  const body = useMemo(() => seasonTryBody(row, all), [row, all]);
  const { status, answer, run } = useTryIt(trySeasons, body);
  return (
    <TryBlock status={status} onRun={() => void run()} label={t('button')}>
      {answer ? <Answer answer={answer} /> : null}
    </TryBlock>
  );
}
