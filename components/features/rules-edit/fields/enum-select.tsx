'use client';

import type { ReactNode } from 'react';
import { Select } from '@/components/ui/select';
import { FieldShell } from './field-shell';

export interface Choice {
  value: string;
  label: string;
}

interface EnumSelectProps {
  template: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  /** The allowed values with their words: the values come from the schema's descriptor, the words from the catalog. */
  choices: readonly Choice[];
  /** A first option that stands for "nothing chosen" (value ''). */
  empty?: string;
  hint?: ReactNode;
  className?: string;
}

/** A native select in a field. */
export function EnumSelect({ template, label, value, onChange, choices, empty, hint, className }: EnumSelectProps) {
  return (
    <FieldShell template={template} label={label} hint={hint} className={className}>
      {(control) => (
        <Select {...control} value={value} onChange={(e) => onChange(e.target.value)}>
          {empty !== undefined ? <option value="">{empty}</option> : null}
          {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
      )}
    </FieldShell>
  );
}
