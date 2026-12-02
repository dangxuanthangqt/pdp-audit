// `shared/naming` as data: the pattern sets (a map by name; each set a list of patterns), the trademarks (a list, order kept) and
// the capitalization whitelist. A set that exists is not renamed here (every profile that uses it names it): only a new one has
// a name to type.

import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { decisionToForm, emptyDecision, rowsOf, withDecision, type DecisionForm, type Row } from '../profile/form-primitives';
import type { RowIndex } from '../profile/issue-field-map';
import type { TextRow } from '../profile/price-form-model';
import { entry, listOut, presenceOf, repeated, wordsToForm, wordsToValue, type Presence, type WordsForm } from './shared-form-parts';

export interface PatternSetRow extends Row {
  name: string;
  /** Added in this page: its name can still be typed. */
  isNew: boolean;
  patterns: TextRow[];
  decision: DecisionForm;
}
export interface TrademarkRow extends Row {
  word: string;
  form: string;
  decision: DecisionForm;
}
export interface NamingForm {
  sets: PatternSetRow[];
  setsBase: Presence;
  trademarks: TrademarkRow[];
  trademarksBase: Presence;
  whitelist: WordsForm;
  decision: DecisionForm;
}

export const emptyPatternSet = (rid: string): PatternSetRow => ({ rid, name: '', isNew: true, patterns: [], decision: emptyDecision() });
export const emptyTrademark = (rid: string): TrademarkRow => ({ rid, word: '', form: '', decision: emptyDecision() });

export const namingToForm = (v: SharedParams['naming']): NamingForm => ({
  sets: rowsOf(Object.entries(v.pattern_sets ?? {}), ([name, set], rid) => ({
    name, isNew: false, patterns: rowsOf(set.patterns, (text) => ({ text }), rid), decision: decisionToForm(set.decision),
  })),
  setsBase: presenceOf(v.pattern_sets),
  trademarks: rowsOf(v.trademarks, (t) => ({ word: t.word, form: t.form, decision: decisionToForm(t.decision) })),
  trademarksBase: presenceOf(v.trademarks),
  whitelist: wordsToForm(v.capitalization_whitelist),
  decision: decisionToForm(v.decision),
});

export function namingToValue(f: NamingForm): Record<string, unknown> {
  const sets = f.sets.length > 0 || f.setsBase === 'value';
  return {
    ...(sets && { pattern_sets: Object.fromEntries(f.sets.map((s) => [s.name, { patterns: s.patterns.map((p) => p.text), ...withDecision(s.decision) }])) }),
    ...entry('trademarks', listOut(f.trademarks, f.trademarksBase, (t) => ({ word: t.word, form: t.form, ...withDecision(t.decision) }))),
    ...entry('capitalization_whitelist', wordsToValue(f.whitelist)),
    ...withDecision(f.decision),
  };
}

export const namingRows = (f: NamingForm): RowIndex => ({
  lists: {
    trademarks: f.trademarks.map((t) => t.rid),
    ...Object.fromEntries(f.sets.map((s) => [`pattern_sets.*.patterns#${s.rid}`, s.patterns.map((p) => p.rid)])),
  },
  maps: { pattern_sets: f.sets.map((s) => ({ key: s.name, rid: s.rid })) },
});

/** The names two sets have (JSON holds one value per key, so such a map cannot even be sent). */
export const setNamesRepeat = (f: NamingForm): ReadonlySet<string> => repeated(f.sets.map((s) => s.name));
