'use client';

import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { helpKeyOf } from '@/components/features/guide-rule-file/field-meaning-keys';
import { cn } from '@/lib/ui/cn';
import { FieldError } from './field-error';
import { useFieldIssues, useIsRequired } from './field-context';
import { SettingHelp } from './setting-help';

/** What a control inside a field needs: its id (for the label), `aria-invalid` and `aria-describedby`. */
export interface ControlProps {
  id: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

interface FieldShellProps {
  /** The schema's path of this field (`price.packs[].size`): where the issues of the server for it are found, and `data-field`. */
  template: string;
  label: ReactNode;
  hint?: ReactNode;
  /** An error the form itself knows (a map key used twice: JSON cannot even carry it to the server). */
  localError?: ReactNode;
  /** A group of controls (one legend) instead of one control and its label. */
  group?: boolean;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}

/**
 * One field: a real label, the control, the hint, and under it the issues of the server for this field. The line under the
 * control keeps its height, so a message appearing or going does not move what is below. "(bắt buộc)" comes from the schema,
 * as words (not only a star). The control gets `aria-invalid` only for an error (a warning does not block).
 */
export function FieldShell({ template, label, hint, localError, group = false, className, children }: FieldShellProps) {
  const t = useTranslations('rulesProfileEdit.field');
  const tHelp = useTranslations('guideRuleFile.fieldHelp') as unknown as (key: string) => string; // keys come from HELP_KEYS; the content test proves them
  const id = useId();
  const nameId = `${id}-name`;
  const issues = useFieldIssues(template);
  const required = useIsRequired(template);
  const invalid = localError !== undefined || issues.some((i) => i.severity === 'error');
  // A main field with no hint of its own shows the one-line summary of its help under the box (always visible, not behind the ⓘ).
  const helpKey = helpKeyOf(template);
  const shownHint = hint ?? (helpKey ? tHelp(`${helpKey}.short`) : undefined);
  const hintId = shownHint ? `${id}-hint` : undefined;
  const errorId = issues.length || localError ? `${id}-error` : undefined;
  const control: ControlProps = { id, 'aria-invalid': invalid || undefined, 'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined };
  const name = (
    <>
      {label}
      {required ? <span className="ml-1 font-normal text-muted-foreground">{t('required')}</span> : null}
    </>
  );
  const below = (
    <div className="flex min-h-4 flex-col gap-1">
      {shownHint ? <p id={hintId} className="text-xs text-pretty text-muted-foreground">{shownHint}</p> : null}
      {localError ? <p id={errorId} className="text-xs text-status-fail">{localError}</p> : <FieldError issues={issues} id={`${id}-error`} />}
    </div>
  );
  const Wrapper = group ? 'fieldset' : 'div';
  return (
    <Wrapper data-field={template} aria-labelledby={group ? nameId : undefined} className={cn('flex min-w-0 flex-col gap-1.5 border-0 p-0', className)}>
      {group ? (
        // the group is named by the words only: the ⓘ button inside the legend would otherwise be part of the name
        <legend className="mb-1.5 p-0 text-sm font-medium text-foreground"><span id={nameId}>{name}</span><SettingHelp template={template} name={label} /></legend>
      ) : (
        <div className="flex items-center">
          <label htmlFor={id} className="text-sm font-medium text-foreground">{name}</label>
          <SettingHelp template={template} name={label} />
        </div>
      )}
      {children(control)}
      {below}
    </Wrapper>
  );
}
