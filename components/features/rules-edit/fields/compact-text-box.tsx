'use client';

import { useId } from 'react';
import { Input } from '@/components/ui/input';
import type { DecisionForm } from '../profile/form-primitives';
import { DecisionFields } from './decision-fields';
import { FieldError } from './field-error';
import { useFieldIssues } from './field-context';

interface CompactTextBoxProps {
  /** The schema's path of the word (`spelling.brand_words[]`). */
  template: string;
  /** The box's name (it has no visible label: the list's heading says what the words are), e.g. "Từ 12". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** A word that came with a decision keeps it, in its row. */
  decision?: DecisionForm;
  onDecisionChange?: (decision: DecisionForm) => void;
  inputMode?: 'decimal';
}

/** One word of a compact list: the box named for screen readers, its issues right under it, and the word's decision when it has one. */
export function CompactTextBox({ template, label, value, onChange, decision, onDecisionChange, inputMode }: CompactTextBoxProps) {
  const id = useId();
  const issues = useFieldIssues(template);
  const errorId = issues.length ? `${id}-error` : undefined;
  return (
    <div data-field={template} className="flex min-w-0 flex-col gap-1">
      <Input
        id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} inputMode={inputMode} autoComplete="off" spellCheck={false} lang="en"
        aria-invalid={issues.some((i) => i.severity === 'error') || undefined} aria-describedby={errorId}
      />
      <FieldError issues={issues} id={`${id}-error`} />
      {decision && onDecisionChange ? <DecisionFields template={`${template}.decision`} value={decision} onChange={onDecisionChange} /> : null}
    </div>
  );
}
