// The small parts the forms of the 8 shared settings are made of, as pure data: a word list that can also be absent or `null`,
// an optional list of objects, an optional number. A round trip loses nothing (the form says what the rules said: a key that was
// absent stays absent, a `null` stays `null` until a row is added).

import { type TextItem } from '@/lib/rules/decision-schema';
import { decisionToForm, decisionToValue, rowsOf } from '../profile/form-primitives';
import { readNumber } from '../profile/form-text-number';
import type { RowIndex } from '../profile/issue-field-map';
import type { TextRow } from '../profile/price-form-model';

/** How a list or a text was in the rules: `absent` (no key), `null`, or a `value`. It decides what an emptied one is written back as. */
export type Presence = 'absent' | 'null' | 'value';

export const presenceOf = (v: unknown): Presence => (v === undefined ? 'absent' : v === null ? 'null' : 'value');

/** The rows as a list. No rows: `null` if it was `null`, `[]` if it was a list (also when it was emptied), no key if it was absent. */
export function listOut<R, V>(rows: readonly R[], base: Presence, make: (row: R) => V): V[] | null | undefined {
  if (rows.length > 0) return rows.map(make);
  return base === 'null' ? null : base === 'value' ? [] : undefined;
}

/** A list of words: its rows (a word that has a decision keeps it) and how it was. */
export interface WordsForm {
  rows: TextRow[];
  base: Presence;
}
export const noWords = (): WordsForm => ({ rows: [], base: 'absent' });

/** `parent` is the id of the row this list sits in (its rows are then `<parent>.<position>`). */
export const wordsToForm = (list: readonly TextItem[] | null | undefined, parent?: string): WordsForm => ({
  base: presenceOf(list),
  rows: rowsOf(list ?? undefined, (item) => (typeof item === 'string' ? { text: item } : { text: item.value, decision: decisionToForm(item.decision), decisionFor: item.value }), parent),
});

/**
 * A word with a decision is `{value, decision}`; with none it is the plain word. The decision is about the word it came with: a
 * word typed over is another value, so it goes out plain (typing the old word back gives its decision back).
 */
const wordItem = (row: TextRow): TextItem => {
  const decision = row.decision && (row.decisionFor === undefined || row.decisionFor === row.text) ? decisionToValue(row.decision) : undefined;
  return decision ? { value: row.text, decision } : row.text;
};
export const wordsToValue = (f: WordsForm): TextItem[] | null | undefined => listOut(f.rows, f.base, wordItem);

/** An optional number typed as text: nothing typed is no key; what is typed goes as typed (a number when it reads as one). */
export const numberEntry = <K extends string>(key: K, text: string): { [P in K]?: number | string } =>
  (text.trim() === '' ? {} : { [key]: readNumber(text) }) as { [P in K]?: number | string };

/** `{key: value}` unless the value is undefined (no key). */
export const entry = <K extends string>(key: K, value: unknown): { [P in K]?: unknown } => (value === undefined ? {} : ({ [key]: value } as { [P in K]?: unknown }));

/** An optional text typed as text: nothing typed is no key. */
export const textEntry = <K extends string>(key: K, text: string): { [P in K]?: string } => (text === '' ? {} : ({ [key]: text } as { [P in K]?: string }));

/** No list and no map in the form (thresholds): nothing for an issue to be located in. */
export const noRows: RowIndex = { lists: {}, maps: {} };

/** The values that more than one row has (two pattern sets with one name: JSON holds one value per key, so such a map cannot be sent). */
export function repeated(keys: readonly string[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const key of keys) (seen.has(key) ? twice : seen).add(key);
  return twice;
}
