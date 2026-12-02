// `shared/spelling` as data: the two spell-check lists, kept apart (merging them would change a check).

import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { decisionToForm, withDecision, type DecisionForm } from '../profile/form-primitives';
import type { RowIndex } from '../profile/issue-field-map';
import { entry, wordsToForm, wordsToValue, type WordsForm } from './shared-form-parts';

export interface SpellingForm {
  brand: WordsForm;
  description: WordsForm;
  decision: DecisionForm;
}

export const spellingToForm = (v: SharedParams['spelling']): SpellingForm => ({
  brand: wordsToForm(v.brand_words),
  description: wordsToForm(v.description_words),
  decision: decisionToForm(v.decision),
});

export const spellingToValue = (f: SpellingForm): Record<string, unknown> => ({
  ...entry('brand_words', wordsToValue(f.brand)),
  ...entry('description_words', wordsToValue(f.description)),
  ...withDecision(f.decision),
});

export const spellingRows = (f: SpellingForm): RowIndex => ({
  lists: { brand_words: f.brand.rows.map((r) => r.rid), description_words: f.description.rows.map((r) => r.rid) },
  maps: {},
});
