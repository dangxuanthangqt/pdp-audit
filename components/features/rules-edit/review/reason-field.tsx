import { useTranslations } from 'next-intl';
import { useId, type Ref } from 'react';
import { controlClasses } from '@/components/ui/input';
import { cn } from '@/lib/ui/cn';
import type { ReviewCopy } from './review-copy';

/** The reason is 1 to this many characters: the same limit as `MAX_REASON_LENGTH` of lib/rules/edit/apply-rule-draft.ts (pinned by a test). */
export const REASON_MAX = 500;

interface ReasonFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** The person tried to apply without a reason: the field says so and is marked invalid. */
  invalid: boolean;
  fieldRef: Ref<HTMLTextAreaElement>;
  /** Other words for where the reason is written (the default says "with the file name") and its label. */
  copy?: Pick<ReviewCopy, 'reasonHint' | 'reasonLabel'>;
}

/**
 * The reason for a change, written into the History. A real label, a hint that says where it goes, a counter, and the
 * complaint in words under the field (the button is not locked: a locked button would not say why). The textarea reuses the
 * look of the app's inputs (controlClasses, 16 px under md) and grows in height.
 */
export function ReasonField({ value, onChange, invalid, fieldRef, copy }: ReasonFieldProps) {
  const t = useTranslations('rulesEdit.confirm');
  const id = useId();
  return (
    <div className="mt-4 flex flex-col gap-1.5">
      <label htmlFor={`${id}-reason`} className="text-sm font-medium text-foreground">{copy?.reasonLabel ?? t('reason')}</label>
      <textarea
        id={`${id}-reason`}
        ref={fieldRef}
        value={value}
        maxLength={REASON_MAX}
        aria-invalid={invalid || undefined}
        aria-describedby={`${id}-hint${invalid ? ` ${id}-error` : ''}`}
        onChange={(e) => onChange(e.target.value)}
        className={cn(controlClasses, 'h-auto min-h-24 resize-y py-2 md:h-auto')}
      />
      <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
        <p id={`${id}-hint`} className="text-pretty">{copy?.reasonHint ?? t('reasonHint', { max: String(REASON_MAX) })}</p>
        <p aria-live="off" className="num shrink-0">{value.length}/{REASON_MAX}</p>
      </div>
      {invalid ? <p id={`${id}-error`} role="alert" className="text-sm font-medium text-status-fail">{t('reasonRequired')}</p> : null}
    </div>
  );
}
