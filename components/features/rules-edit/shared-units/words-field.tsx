'use client';

import type { ReactNode } from 'react';
import { WordListEditor } from '../fields/word-list-editor';
import type { WordsForm } from './shared-form-parts';

interface WordsFieldProps {
  /** The schema's path of the list (`spelling.brand_words`, `occasions[].google`). */
  template: string;
  label: string;
  /** What one box is called: the box is then named "<item> <position>". */
  itemLabel: string;
  words: WordsForm;
  onChange: (words: WordsForm) => void;
  hint?: ReactNode;
  /** The row this list sits in (`i2`, or `i2.google` when the row has several lists): the ids of its rows start with it. */
  parentRid?: string;
}

/** A long list of words as compact rows with a search box (the order of a set of words is not a meaning): `WordListEditor` on a `WordsForm`. */
export function WordsField({ template, label, itemLabel, words, onChange, hint, parentRid }: WordsFieldProps) {
  return <WordListEditor compact template={template} label={label} itemLabel={itemLabel} rows={words.rows} onChange={(rows) => onChange({ ...words, rows })} hint={hint} parentRid={parentRid} />;
}
