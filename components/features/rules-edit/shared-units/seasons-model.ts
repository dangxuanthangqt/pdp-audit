// `shared/seasons` as data: three numbers, the occasions (their order decides the season results) and the occasions left out.
// An occasion's date is one of three boxes, all kept: the first that has a value is the one the calendar reads.

import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { decisionToForm, emptyDecision, rowsOf, withDecision, type DecisionForm, type Row } from '../profile/form-primitives';
import { numberText } from '../profile/form-text-number';
import type { RowIndex } from '../profile/issue-field-map';
import { entry, noWords, numberEntry, textEntry, wordsToForm, wordsToValue, type WordsForm } from './shared-form-parts';

export interface OccasionRow extends Row {
  occasion: string;
  google: WordsForm;
  hebcal: WordsForm;
  nagerSg: WordsForm;
  fixed: string;
  rangeFrom: string;
  rangeTo: string;
  rule: string;
  keywords: WordsForm;
  excludeKeywords: WordsForm;
  decision: DecisionForm;
}
export interface SeasonsForm {
  lookaheadDays: string;
  membershipMaxAgeHours: string;
  calendarMaxAgeDays: string;
  occasions: OccasionRow[];
  excluded: WordsForm;
  decision: DecisionForm;
}

export const emptyOccasion = (rid: string): OccasionRow => ({
  rid, occasion: '', google: noWords(), hebcal: noWords(), nagerSg: noWords(), fixed: '', rangeFrom: '', rangeTo: '', rule: '', keywords: noWords(), excludeKeywords: noWords(), decision: emptyDecision(),
});

export const seasonsToForm = (v: SharedParams['seasons']): SeasonsForm => ({
  lookaheadDays: numberText(v.lookahead_days),
  membershipMaxAgeHours: numberText(v.membership_max_age_hours),
  calendarMaxAgeDays: numberText(v.calendar_max_age_days),
  occasions: rowsOf(v.occasions, (o, rid) => ({
    occasion: o.occasion,
    google: wordsToForm(o.google, `${rid}.google`), hebcal: wordsToForm(o.hebcal, `${rid}.hebcal`), nagerSg: wordsToForm(o.nager_sg, `${rid}.nager_sg`),
    fixed: o.fixed ?? '', rangeFrom: o.range?.[0] ?? '', rangeTo: o.range?.[1] ?? '', rule: o.rule ?? '',
    keywords: wordsToForm(o.keywords, `${rid}.keywords`), excludeKeywords: wordsToForm(o.exclude_keywords, `${rid}.exclude_keywords`), decision: decisionToForm(o.decision),
  })),
  excluded: wordsToForm(v.excluded),
  decision: decisionToForm(v.decision),
});

const occasionToValue = (o: OccasionRow): Record<string, unknown> => ({
  occasion: o.occasion,
  ...entry('google', wordsToValue(o.google)), ...entry('hebcal', wordsToValue(o.hebcal)), ...entry('nager_sg', wordsToValue(o.nagerSg)),
  ...textEntry('fixed', o.fixed),
  ...(o.rangeFrom !== '' || o.rangeTo !== '' ? { range: [o.rangeFrom, o.rangeTo] } : {}),
  ...textEntry('rule', o.rule),
  ...entry('keywords', wordsToValue(o.keywords)), ...entry('exclude_keywords', wordsToValue(o.excludeKeywords)),
  ...withDecision(o.decision),
});

export const seasonsToValue = (f: SeasonsForm): Record<string, unknown> => ({
  ...numberEntry('lookahead_days', f.lookaheadDays),
  ...numberEntry('membership_max_age_hours', f.membershipMaxAgeHours),
  ...numberEntry('calendar_max_age_days', f.calendarMaxAgeDays),
  occasions: f.occasions.map(occasionToValue),
  ...entry('excluded', wordsToValue(f.excluded)),
  ...withDecision(f.decision),
});

export const seasonsRows = (f: SeasonsForm): RowIndex => ({
  lists: {
    occasions: f.occasions.map((o) => o.rid),
    excluded: f.excluded.rows.map((w) => w.rid),
    ...Object.fromEntries(
      f.occasions.flatMap((o) =>
        ([['google', o.google], ['hebcal', o.hebcal], ['nager_sg', o.nagerSg], ['keywords', o.keywords], ['exclude_keywords', o.excludeKeywords]] as const).map(
          ([name, words]) => [`occasions[].${name}#${o.rid}`, words.rows.map((w) => w.rid)],
        ),
      ),
    ),
  },
  maps: {},
});
