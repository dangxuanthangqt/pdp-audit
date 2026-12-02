'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { newRid } from '../profile/form-primitives';
import type { TextRow } from '../profile/price-form-model';
import { ListEditor } from './keyed-list-table';
import { TextField } from './text-field';

interface WordListEditorProps {
  /** The schema's path of the list (`name.patterns`, `notes`, `price.allowed.non_license`): each row is `<path>[]`. */
  template: string;
  label: string;
  /** What one row's box is called ("Mẫu", "Giá"). */
  itemLabel: string;
  rows: readonly TextRow[];
  onChange: (rows: TextRow[]) => void;
  hint?: ReactNode;
  /** Numbers (the accepted prices of a nesting card) instead of words: the box is a number box. */
  numbers?: boolean;
}

/** A list of one-line texts (name patterns, notes) or of numbers: the rows of a ListEditor with one box each. */
export function WordListEditor({ template, label, itemLabel, rows, onChange, hint, numbers = false }: WordListEditorProps) {
  const t = useTranslations('rulesProfileEdit.list');
  return (
    <ListEditor template={template} label={label} rows={rows} onChange={onChange} makeRow={() => ({ rid: newRid(), text: '' })} hint={hint ?? t('orderKept')}>
      {(row, update, index) => (
        <TextField template={`${template}[]`} label={`${itemLabel} ${index + 1}`} value={row.text} onChange={(text) => update({ text })} inputMode={numbers ? 'decimal' : undefined} />
      )}
    </ListEditor>
  );
}
