'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { newRid } from '../profile/form-primitives';
import type { TextRow } from '../profile/price-form-model';
import { CompactTextBox } from './compact-text-box';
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
  /** A long list of words (spelling, aliases): one line per word with a search box, no Up / Down (the order is not a meaning), Add first. */
  compact?: boolean;
  /** For a list inside the row of another list: that row's id, so a row added here carries it (`i2.n5`). */
  parentRid?: string;
}

/** A list of one-line texts (name patterns, notes) or of numbers: the rows of a ListEditor with one box each. */
export function WordListEditor({ template, label, itemLabel, rows, onChange, hint, numbers = false, compact = false, parentRid }: WordListEditorProps) {
  const t = useTranslations('rulesProfileEdit.list');
  return (
    <ListEditor
      template={template} label={label} rows={rows} onChange={onChange} makeRow={(): TextRow => ({ rid: newRid(parentRid), text: '' })} hint={hint ?? (compact ? undefined : t('orderKept'))}
      compact={compact} reorder={!compact} rowIssues={compact ? undefined : false} search={compact ? (row) => row.text : undefined}
    >
      {(row, update, index) =>
        compact ? (
          <CompactTextBox
            template={`${template}[]`} label={`${itemLabel} ${index + 1}`} value={row.text} onChange={(text) => update({ text })} inputMode={numbers ? 'decimal' : undefined}
            decision={row.decision} onDecisionChange={(decision) => update({ decision })}
          />
        ) : (
          <TextField template={`${template}[]`} label={`${itemLabel} ${index + 1}`} value={row.text} onChange={(text) => update({ text })} inputMode={numbers ? 'decimal' : undefined} />
        )
      }
    </ListEditor>
  );
}
