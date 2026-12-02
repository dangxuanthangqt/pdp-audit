// `shared/recipients` as data: the words that may stand in front of a recipient ("for Spanish Mom") and the recipients, each with the
// words accepted after "Sentiment Set for …" (a list that may be `null`, kept as it was until a word is added).

import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { decisionToForm, emptyDecision, rowsOf, withDecision, type DecisionForm, type Row } from '../profile/form-primitives';
import type { RowIndex } from '../profile/issue-field-map';
import { entry, listOut, presenceOf, wordsToForm, wordsToValue, type Presence, type WordsForm } from './shared-form-parts';

export interface RecipientRow extends Row {
  recipient: string;
  words: WordsForm;
  decision: DecisionForm;
}
export interface RecipientsForm {
  prefixes: WordsForm;
  recipients: RecipientRow[];
  recipientsBase: Presence;
  decision: DecisionForm;
}

export const emptyRecipient = (rid: string): RecipientRow => ({ rid, recipient: '', words: { rows: [], base: 'value' }, decision: emptyDecision() });

export const recipientsToForm = (v: SharedParams['recipients']): RecipientsForm => ({
  prefixes: wordsToForm(v.language_prefixes),
  recipients: rowsOf(v.recipients, (r, rid) => ({ recipient: r.recipient, words: wordsToForm(r.words, rid), decision: decisionToForm(r.decision) })),
  recipientsBase: presenceOf(v.recipients),
  decision: decisionToForm(v.decision),
});

/** The words are required (a list or `null`): a row that never had any is `[]`. */
const recipientWords = (r: RecipientRow) => {
  const words = wordsToValue(r.words);
  return words === undefined ? [] : words;
};

export const recipientsToValue = (f: RecipientsForm): Record<string, unknown> => ({
  ...entry('language_prefixes', wordsToValue(f.prefixes)),
  ...entry('recipients', listOut(f.recipients, f.recipientsBase, (r) => ({ recipient: r.recipient, words: recipientWords(r), ...withDecision(r.decision) }))),
  ...withDecision(f.decision),
});

export const recipientsRows = (f: RecipientsForm): RowIndex => ({
  lists: {
    language_prefixes: f.prefixes.rows.map((r) => r.rid),
    recipients: f.recipients.map((r) => r.rid),
    ...Object.fromEntries(f.recipients.map((r) => [`recipients[].words#${r.rid}`, r.words.rows.map((w) => w.rid)])),
  },
  maps: {},
});
