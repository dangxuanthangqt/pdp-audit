'use client';

import { Copy, CircleX, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/ui/cn';
import type { IssueView } from '../review/draft-api-types';
import { useFieldIssues } from './field-context';
import { useIssueSentence } from '../review/issue-row';

/** One issue under its field: icon + the sentence in the app's language, and (folded) the technical line in English with a copy button. */
function OneIssue({ issue }: { issue: IssueView }) {
  const t = useTranslations('rulesProfileEdit.field');
  const tIssue = useTranslations('rulesEdit.issue');
  const { toast } = useToast();
  const sentence = useIssueSentence();
  const error = issue.severity === 'error';
  const Icon = error ? CircleX : TriangleAlert;
  const { technical, display } = issue.location;

  async function copy() {
    try {
      await navigator.clipboard.writeText(technical);
      toast({ title: tIssue('copied'), description: technical, variant: 'success' });
    } catch {
      toast({ title: tIssue('copyFailed'), description: technical, variant: 'error' });
    }
  }

  return (
    <li className="flex flex-col gap-1">
      <p className={cn('flex items-start gap-1.5 text-xs text-pretty', error ? 'text-status-fail' : 'text-status-manual')}>
        <Icon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
        <span className="min-w-0 wrap-anywhere">{sentence(issue)}</span>
      </p>
      <details className="text-xs text-muted-foreground">
        <summary className="w-fit cursor-pointer rounded-full px-1 hover:text-foreground">{t('technical')}</summary>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p lang="en" className="min-w-0 flex-[1_1_14rem] font-mono wrap-anywhere">{technical}</p>
          <Button variant="secondary" size="sm" onClick={() => void copy()} aria-label={tIssue('copyLabel', { where: display })}>
            <Copy aria-hidden="true" />
            {tIssue('copy')}
          </Button>
        </div>
      </details>
    </li>
  );
}

interface FieldErrorProps {
  issues: readonly IssueView[];
  id: string;
  /** The issue is about a part with no control of its own (a section, a list, a row): the first error can take the focus. */
  anchor?: boolean;
  className?: string;
}

/** The issues of a field, as a list; nothing when there are none. The field itself carries `aria-invalid` and `aria-describedby={id}`. */
export function FieldError({ issues, id, anchor = false, className }: FieldErrorProps) {
  if (issues.length === 0) return null;
  const hasError = issues.some((i) => i.severity === 'error');
  return (
    <ul id={id} tabIndex={anchor && hasError ? -1 : undefined} data-error-anchor={anchor && hasError ? '' : undefined} className={cn('flex flex-col gap-1.5 outline-hidden', className)}>
      {issues.map((issue, i) => <OneIssue key={`${issue.code}-${issue.path}-${i}`} issue={issue} />)}
    </ul>
  );
}

/**
 * The issues of a part that has no control of its own (a section, an object such as `price.prices`): under its heading, the
 * first error can take the focus. It always leaves `data-field` for the part (a box that takes no room: `display: contents`).
 */
export function PartIssues({ template, className }: { template: string; className?: string }) {
  return (
    <div data-field={template} className="contents">
      <FieldError issues={useFieldIssues(template)} id={`${template}-part-error`} anchor className={className} />
    </div>
  );
}
