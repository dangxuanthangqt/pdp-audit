'use client';

import { Input } from '@/components/ui/input';
import { FieldShell } from './field-shell';
import type { ReactNode } from 'react';

interface TextFieldProps {
  template: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  localError?: ReactNode;
  /** `numeric`/`decimal` for a number box (the value stays text: the server decides what it is). */
  inputMode?: 'numeric' | 'decimal';
  /** Rule data (names, patterns, keywords): English text, no spell check. False for what a person writes (a decision). */
  data?: boolean;
  type?: 'text' | 'date';
  className?: string;
}

/** A one-line text box in a field. */
export function TextField({ template, label, value, onChange, hint, localError, inputMode, data = true, type = 'text', className }: TextFieldProps) {
  return (
    <FieldShell template={template} label={label} hint={hint} localError={localError} className={className}>
      {(control) => (
        <Input
          {...control}
          type={type}
          value={value}
          inputMode={inputMode}
          autoComplete="off"
          spellCheck={data ? false : undefined}
          lang={data ? 'en' : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </FieldShell>
  );
}
