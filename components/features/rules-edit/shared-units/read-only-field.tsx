'use client';

import { useId, type ReactNode } from 'react';
import { FieldError } from '../fields/field-error';
import { useFieldIssues } from '../fields/field-context';

/** A value the page shows and does not let you change (an Odoo field name, the name of a pattern set that exists): label, the value as code, an optional note, and the issues of the field. */
export function ReadOnlyField({ template, label, value, note }: { template: string; label: string; value: string; note?: ReactNode }) {
  const issues = useFieldIssues(template);
  const id = useId();
  return (
    <div data-field={template} className="flex min-w-0 flex-col gap-1">
      <span className="text-sm font-medium text-foreground">{label}</span>
      <code lang="en" className="font-mono text-sm wrap-anywhere text-foreground">{value}</code>
      {note ? <span className="text-xs text-pretty text-muted-foreground">{note}</span> : null}
      <FieldError issues={issues} id={`${id}-error`} />
    </div>
  );
}
