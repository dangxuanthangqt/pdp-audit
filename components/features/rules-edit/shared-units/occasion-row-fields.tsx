'use client';

import { useTranslations } from 'next-intl';
import { DecisionFields } from '../fields/decision-fields';
import { TextField } from '../fields/text-field';
import { SeasonTryResult } from '../try-it/season-try-result';
import { OccasionDateFields } from './occasion-date-fields';
import type { OccasionRow } from './seasons-model';
import { WordsField } from './words-field';

interface Props {
  row: OccasionRow;
  update: (patch: Partial<OccasionRow>) => void;
  /** Every occasion of the form (the other ones may claim the same collections as this one). */
  all: readonly OccasionRow[];
}

/** What is inside one occasion: its name, the names the three calendars know it by, its date, the keywords that put a collection in it (and out of it), its decision. */
export function OccasionRowFields({ row, update, all }: Props) {
  const t = useTranslations('rulesSharedEdit.seasons');
  // An occasion has five lists: each list's rows are numbered under `<row>.<list>`, so no two lists give one row id twice.
  const list = (name: 'google' | 'hebcal' | 'nager_sg' | 'keywords' | 'exclude_keywords', key: 'google' | 'hebcal' | 'nagerSg' | 'keywords' | 'excludeKeywords', label: string, item: string, hint?: string) => (
    <WordsField template={`occasions[].${name}`} label={label} itemLabel={item} words={row[key]} onChange={(words) => update({ [key]: words })} parentRid={`${row.rid}.${name}`} hint={hint} />
  );
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <TextField template="occasions[].occasion" label={t('occasion')} hint={t('occasionHint')} value={row.occasion} onChange={(occasion) => update({ occasion })} className="max-w-md" />
      <OccasionDateFields row={row} onChange={update} />
      {list('google', 'google', t('google'), t('calendarName'))}
      {list('hebcal', 'hebcal', t('hebcal'), t('calendarName'))}
      {list('nager_sg', 'nagerSg', t('nagerSg'), t('calendarName'))}
      {list('keywords', 'keywords', t('keywords'), t('keyword'), t('keywordsHint'))}
      {list('exclude_keywords', 'excludeKeywords', t('excludeKeywords'), t('keyword'), t('excludeKeywordsHint'))}
      <SeasonTryResult row={row} all={all} />
      <DecisionFields template="occasions[].decision" value={row.decision} onChange={(decision) => update({ decision })} />
    </div>
  );
}
