'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { cn } from '@/lib/ui/cn';
import { FieldError } from './field-error';
import { RowScope, useFieldIssues, useRowHasIssue } from './field-context';
import { ListRowControls, type RowAction } from './list-row-controls';

interface ListRowProps {
  rid: string;
  /** 0-based. */
  index: number;
  count: number;
  /** The list's name (for the buttons) and the schema's path of one row (`price.packs[]`). */
  list: string;
  rowTemplate: string;
  reorder: boolean;
  /** One line: the fields and the buttons side by side, no box and no row title. `lines`: the same, one row under the other with a rule between (a table). */
  compact: boolean | 'lines';
  /** False: no Delete on this row. */
  removable: boolean;
  /** What the row is called for assistive technology (`lines` rows have no title of their own). */
  name: string;
  /** False: the issues of the row are not repeated above its field (a one-box row: the box shows them). */
  rowIssues: boolean;
  /** Folded row: this says what is inside. Undefined: the row is a box that is always open. */
  summary?: ReactNode;
  /** Hidden by the search (it stays in the page, so what was typed in it is kept). */
  filtered: boolean;
  onAction: (action: RowAction) => void;
  children: ReactNode;
}

/** The issues about the whole row (a pack that is never chosen, a repeated key). */
function RowIssues({ template, rid }: { template: string; rid: string }) {
  return <FieldError issues={useFieldIssues(template)} id={`${template}-${rid}-row-error`} anchor />;
}

/** A row the person added in this page (`n3`, or `i2.n3` inside a parent): it starts open. */
const isAdded = (rid: string): boolean => /(^|\.)n\d+$/.test(rid);

/**
 * One row of a ListEditor, in one of three shapes. A box with its title, fields and buttons (the default). A line (`compact`: a
 * word and Delete; the field under it shows its own issues; `lines` also shows the issues of the row). A folded `<details>` with a summary and the buttons beside it, outside the summary (a click on a button must
 * not fold the row); it opens by itself when something under it has an issue.
 */
export function ListRow({ rid, index, count, list, rowTemplate, reorder, compact, removable, name, rowIssues, summary, filtered, onAction, children }: ListRowProps) {
  const t = useTranslations('rulesProfileEdit.list');
  const hasIssue = useRowHasIssue(rid);
  const [open, setOpen] = useState(() => isAdded(rid));
  const controls = <ListRowControls rid={rid} list={list} n={index + 1} count={count} reorder={reorder} removable={removable} onAction={onAction} />;
  const base = { hidden: filtered && !hasIssue, 'data-rid': rid, 'data-field': rowTemplate };

  if (summary !== undefined) {
    return (
      // The buttons sit in the top-right corner over the row (not in a column beside it), so what is inside the row, such as a nested list, uses the full width. The summary keeps clear of them (pr-36 = 3 buttons).
      <li {...base} className="relative min-w-0 rounded-xl border border-border p-3">
        <RowScope rid={rid}>
          <details open={open || hasIssue} onToggle={(e) => setOpen(e.currentTarget.open)} className="min-w-0">
            <summary className={cn(SUMMARY, 'min-h-11 w-full flex-wrap pr-36 text-sm text-foreground md:min-h-10')}>
              <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
              <span className="min-w-0 wrap-anywhere">{summary}</span>
            </summary>
            <div className="mt-3 flex min-w-0 flex-col gap-3">
              {rowIssues ? <RowIssues template={rowTemplate} rid={rid} /> : null}
              {children}
            </div>
          </details>
          <div className="absolute top-3 right-3">{controls}</div>
        </RowScope>
      </li>
    );
  }
  if (compact) {
    return (
      <li {...base} className={cn('flex min-w-0 items-start gap-1', compact === 'lines' && 'border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0')}>
        <RowScope rid={rid}>
          <div role={compact === 'lines' ? 'group' : undefined} aria-label={compact === 'lines' ? name : undefined} className="flex min-w-0 flex-1 flex-col gap-2">
            {compact === 'lines' && rowIssues ? <RowIssues template={rowTemplate} rid={rid} /> : null}
            {children}
          </div>
          {/* `lines` rows have a label above their boxes: the buttons start below it (label 20px + gap 6px), level with the boxes, not with the labels. */}
          <div className={compact === 'lines' ? 'mt-[26px]' : undefined}>{controls}</div>
        </RowScope>
      </li>
    );
  }
  return (
    <li {...base} className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-3">
      <RowScope rid={rid}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">{t('rowLabel', { n: index + 1 })}</p>
          {controls}
        </div>
        {rowIssues ? <RowIssues template={rowTemplate} rid={rid} /> : null}
        {children}
      </RowScope>
    </li>
  );
}
