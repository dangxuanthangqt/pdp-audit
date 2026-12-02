'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { FieldError } from './field-error';
import { RowScope, useFieldIssues } from './field-context';
import { ListRowControls, type RowAction } from './list-row-controls';
import { useListAnnouncer } from './use-list-announcer';
import type { Row } from '../profile/form-primitives';

interface ListEditorProps<R extends Row> {
  /** The schema's path of the list (`price.packs`); a row is `${template}[]`, or `${template}.*` for a map. */
  template: string;
  /** What the list is called, as the person knows it ("Các pack"): heading and the buttons' names. */
  label: string;
  rows: readonly R[];
  onChange: (rows: R[]) => void;
  makeRow: () => R;
  /** The fields of one row. `update` takes the changed fields of that row. */
  children: (row: R, update: (patch: Partial<R>) => void, index: number) => ReactNode;
  /** A sentence about the order, or what the list is for. */
  hint?: ReactNode;
  /** Up and Down (the order of a list is its meaning). A map is not ordered. Default true. */
  reorder?: boolean;
  isMap?: boolean;
}

type Focus = { rid: string; act: RowAction } | { rid: string; field: true } | { add: true };

/**
 * A list of rows: a real `<ul>`; each row a box with its fields and, at its end, Up / Down / Delete; "Add row" at the end of
 * the list. Everything works from the keyboard. After "Add row" the focus goes into the first field of the new row; after
 * Up / Down it stays on the button pressed (the row moved, the button did not leave); after Delete it goes to "Add row". A
 * line for screen readers says where a row went. A row's key is its row id, never its natural key (typing in a key box keeps the row).
 */
export function ListEditor<R extends Row>({ template, label, rows, onChange, makeRow, children, hint, reorder = true, isMap = false }: ListEditorProps<R>) {
  const t = useTranslations('rulesProfileEdit.list');
  const [message, announce] = useListAnnouncer();
  const listRef = useRef<HTMLUListElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const focus = useRef<Focus | null>(null);
  const rowTemplate = isMap ? `${template}.*` : `${template}[]`;
  const listIssues = useFieldIssues(template);

  useEffect(() => {
    const target = focus.current;
    focus.current = null;
    if (!target) return;
    if ('add' in target) return boxRef.current?.querySelector<HTMLElement>('[data-add]')?.focus();
    const row = listRef.current?.querySelector<HTMLElement>(`[data-rid="${target.rid}"]`);
    if ('field' in target) return row?.querySelector<HTMLElement>('input, select, textarea')?.focus();
    row?.querySelector<HTMLElement>(`[data-act="${target.act}"]`)?.focus();
  });

  const update = (rid: string, patch: Partial<R>) => onChange(rows.map((r) => (r.rid === rid ? { ...r, ...patch } : r)));

  function act(index: number, action: RowAction) {
    const row = rows[index]!;
    if (action === 'remove') {
      focus.current = { add: true };
      announce(t('removed', { n: index + 1 }));
      return onChange(rows.filter((r) => r.rid !== row.rid));
    }
    const to = action === 'up' ? index - 1 : index + 1;
    const next = [...rows];
    [next[index], next[to]] = [next[to]!, next[index]!];
    focus.current = { rid: row.rid, act: action };
    announce(t('moved', { pos: to + 1, total: rows.length }));
    onChange(next);
  }

  function add() {
    const row = makeRow();
    focus.current = { rid: row.rid, field: true };
    announce(t('added', { n: rows.length + 1 }));
    onChange([...rows, row]);
  }

  const headingId = `${template}-heading`;
  return (
    <div ref={boxRef} data-field={template} role="group" aria-labelledby={headingId} className="flex min-w-0 flex-col gap-2">
      <h3 id={headingId} className="text-sm font-medium text-heading">{label}</h3>
      {hint ? <p className="text-xs text-pretty text-muted-foreground">{hint}</p> : null}
      <FieldError issues={listIssues} id={`${headingId}-error`} anchor />
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t('empty')}</p> : null}
      <ul ref={listRef} aria-label={label} className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((row, index) => (
          <li key={row.rid} data-rid={row.rid} data-field={rowTemplate} className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-3">
            <RowScope rid={row.rid}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">{t('rowLabel', { n: index + 1 })}</p>
                <ListRowControls list={label} n={index + 1} count={rows.length} reorder={reorder} onAction={(action) => act(index, action)} />
              </div>
              <RowIssues template={rowTemplate} />
              {children(row, (patch) => update(row.rid, patch), index)}
            </RowScope>
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">{message}</p>
      <Button data-add="" variant="secondary" size="sm" className="w-fit" aria-label={t('addLabel', { list: label })} onClick={add}>
        <Plus aria-hidden="true" />
        {t('add')}
      </Button>
    </div>
  );
}

/** Issues about the whole row (a pack that is never chosen, a repeated key). */
function RowIssues({ template }: { template: string }) {
  return <FieldError issues={useFieldIssues(template)} id={`${template}-row-error`} anchor />;
}
