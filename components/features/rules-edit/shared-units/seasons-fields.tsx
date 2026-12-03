'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { NumberField } from '../fields/number-field';
import { ALIGNED_FIELD_ROWS } from '../fields/aligned-field-rows';
import { ListEditor } from '../fields/keyed-list-table';
import { newRid } from '../profile/form-primitives';
import { OccasionRowFields } from './occasion-row-fields';
import { emptyOccasion, type OccasionRow, type SeasonsForm } from './seasons-model';
import type { UnitFormProps } from './unit-form-types';
import { WordsField } from './words-field';

/** One line about an occasion's date for the folded row: the first of one day, range, rule that has a value (the one the calendar reads). */
function dateSummary(row: OccasionRow, none: string): string {
  if (row.fixed !== '') return row.fixed;
  if (row.rangeFrom !== '' || row.rangeTo !== '') return `${row.rangeFrom} – ${row.rangeTo}`;
  return row.rule !== '' ? row.rule : none;
}

/** Seasons: three numbers, the occasions (30; folded, searchable, in the order the results follow) and the occasions left out. */
export function SeasonsFields({ form, onChange }: UnitFormProps<SeasonsForm>) {
  const t = useTranslations('rulesSharedEdit.seasons');
  const tList = useTranslations('rulesProfileEdit.list');
  return (
    <>
      <Panel title={t('numbersTitle')} id="shared-edit-season-numbers">
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${ALIGNED_FIELD_ROWS}`}>
          <NumberField integer template="lookahead_days" label={t('lookaheadDays')} hint={t('lookaheadDaysHint')} value={form.lookaheadDays} onChange={(lookaheadDays) => onChange({ lookaheadDays })} />
          <NumberField template="membership_max_age_hours" label={t('membershipMaxAgeHours')} hint={t('membershipMaxAgeHoursHint')} value={form.membershipMaxAgeHours} onChange={(membershipMaxAgeHours) => onChange({ membershipMaxAgeHours })} />
          <NumberField template="calendar_max_age_days" label={t('calendarMaxAgeDays')} hint={t('calendarMaxAgeDaysHint')} value={form.calendarMaxAgeDays} onChange={(calendarMaxAgeDays) => onChange({ calendarMaxAgeDays })} />
        </div>
      </Panel>
      <Panel title={t('occasionsTitle')} id="shared-edit-occasions">
        <ListEditor<OccasionRow>
          template="occasions" label={t('occasions')} rows={form.occasions} onChange={(occasions) => onChange({ occasions })} makeRow={() => emptyOccasion(newRid())} hint={`${t('occasionsHint')} ${tList('orderKept')}`}
          search={(row) => row.occasion} summary={(row) => `${row.occasion === '' ? t('unnamed') : row.occasion} · ${dateSummary(row, t('noDate'))}`}
        >
          {(row, update) => <OccasionRowFields row={row} update={update} all={form.occasions} />}
        </ListEditor>
      </Panel>
      <Panel title={t('excludedTitle')} id="shared-edit-excluded">
        <WordsField template="excluded" label={t('excluded')} itemLabel={t('occasion')} words={form.excluded} onChange={(excluded) => onChange({ excluded })} hint={t('excludedHint')} />
      </Panel>
    </>
  );
}
