'use client';

import { Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/ui/cn';
import { FieldError } from './field-error';
import { useFieldIssues } from './field-context';
import { ListRow } from './list-row';
import { SettingHelp } from './setting-help';
import type { RowAction } from './list-row-controls';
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
  /** One line per row (a list of words): the box and Delete side by side, a grid of columns from md; Add comes first. */
  compact?: boolean | 'lines';
  /** A row this returns false for has no Delete (a required Odoo column). */
  removable?: (row: R) => boolean;
  /** Instead of the "Add row" button (the Odoo columns offer the fields still missing): given `add`, which appends a row and takes the focus into it. */
  renderAdd?: (add: (row: R) => void) => ReactNode;
  /** What a row is called for assistive technology in `lines` mode (the Odoo field of a column). Default "Row N of <list>". */
  rowName?: (row: R, index: number) => string;
  /** False: the issues of a row are shown only under its fields, not also above them (a row that is one box, as in a list of name patterns). Default true. */
  rowIssues?: boolean;
  /** What a row is found by: with it, a list of more than SEARCH_ABOVE rows gets a search box. Rows that do not match are hidden, not removed. */
  search?: (row: R) => string;
  /** Fold each row into a `<details>` whose summary is this; it opens by itself on an issue; Add comes first. */
  summary?: (row: R, index: number) => ReactNode;
}

/** A list longer than this gets its search box (when it has a `search`). */
export const SEARCH_ABOVE = 20;

type Focus = { rid: string; act: RowAction } | { rid: string; field: true } | { add: true };

/**
 * A list of rows: a real `<ul>`; each row a box with its fields and, at its end, Up / Down / Delete; "Add row" at the end of
 * the list. Everything works from the keyboard. After "Add row" the focus goes into the first field of the new row; after
 * Up / Down it stays on the button pressed (the row moved, the button did not leave); after Delete it goes to "Add row". A
 * line for screen readers says where a row went. A row's key is its row id, never its natural key (typing in a key box keeps the row).
 * Long lists have three options (list-row.tsx, all off by default): `compact`, `search`, `summary` (folded rows).
 */
export function ListEditor<R extends Row>({ template, label, rows, onChange, makeRow, children, hint, reorder = true, isMap = false, compact = false, removable, renderAdd, rowName, rowIssues = true, search, summary }: ListEditorProps<R>) {
  const t = useTranslations('rulesProfileEdit.list');
  // Unique per list: a list inside the rows of another list (a set's patterns) is on the page once per row.
  const headingId = `${useId()}-heading`;
  const [message, announce] = useListAnnouncer();
  const listRef = useRef<HTMLUListElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const focus = useRef<Focus | null>(null);
  const rowTemplate = isMap ? `${template}.*` : `${template}[]`;
  const listIssues = useFieldIssues(template);
  const [query, setQuery] = useState('');
  const searching = search !== undefined && rows.length > SEARCH_ABOVE;
  const wanted = searching ? query.trim().toLowerCase() : '';
  const matches = (row: R) => wanted === '' || search!(row).toLowerCase().includes(wanted);
  const addFirst = compact || summary !== undefined;

  useEffect(() => {
    const target = focus.current;
    focus.current = null;
    if (!target) return;
    // This list's own "Add" and row buttons, by the ids given to them: a list inside a row has the same kinds of buttons.
    if ('add' in target) {
      const add = boxRef.current?.querySelector<HTMLElement>(`[data-add="${headingId}"]`);
      return (add instanceof HTMLButtonElement ? add : add?.querySelector<HTMLElement>('button'))?.focus();
    }
    if ('field' in target) return listRef.current?.querySelector<HTMLElement>(`[data-rid="${target.rid}"]`)?.querySelector<HTMLElement>('input, select, textarea')?.focus();
    listRef.current?.querySelector<HTMLElement>(`[data-controls="${target.rid}"] [data-act="${target.act}"]`)?.focus();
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

  function add(row: R = makeRow()) {
    setQuery(''); // a row that the search would hide must not be added unseen
    focus.current = { rid: row.rid, field: true };
    announce(t('added', { n: rows.length + 1 }));
    onChange([...rows, row]);
  }

  const addButton = renderAdd ? <div data-add={headingId} className="contents"><AddSlot render={renderAdd} onAdd={(row) => add(row)} /></div> : (
    <Button data-add={headingId} variant="secondary" size="sm" className="w-fit" aria-label={t('addLabel', { list: label })} onClick={() => add()}>
      <Plus aria-hidden="true" />
      {t('add')}
    </Button>
  );
  return (
    <div ref={boxRef} data-field={template} role="group" aria-labelledby={headingId} className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center">
        <h3 id={headingId} className="text-sm font-medium text-heading">{label}</h3>
        <SettingHelp template={template} name={label} />
      </div>
      {hint ? <p className="text-xs text-pretty text-muted-foreground">{hint}</p> : null}
      <FieldError issues={listIssues} id={`${headingId}-error`} anchor />
      {addFirst ? addButton : null}
      {searching ? (
        <div role="search" aria-label={t('searchLabel', { list: label })} className="relative max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" aria-label={t('searchLabel', { list: label })} placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" spellCheck={false} className="pl-9" />
        </div>
      ) : null}
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t('empty')}</p> : null}
      {searching ? <p role="status" className={wanted !== '' && !rows.some(matches) ? 'text-sm text-muted-foreground' : 'sr-only'}>{wanted !== '' && !rows.some(matches) ? t('noMatch') : ''}</p> : null}
      <ul ref={listRef} aria-label={label} className={cn('m-0 list-none p-0', compact === true ? 'grid grid-cols-1 gap-x-4 gap-y-1 md:grid-cols-2 xl:grid-cols-3' : compact === 'lines' ? 'flex flex-col' : 'flex flex-col gap-3')}>
        {rows.map((row, index) => (
          <ListRow
            key={row.rid} rid={row.rid} index={index} count={rows.length} list={label} rowTemplate={rowTemplate} reorder={reorder} compact={compact} removable={removable?.(row) ?? true}
            name={rowName?.(row, index) ?? t('rowOf', { n: index + 1, list: label })} rowIssues={rowIssues}
            summary={summary?.(row, index)} filtered={!matches(row)} onAction={(action) => act(index, action)}
          >
            {children(row, (patch) => update(row.rid, patch), index)}
          </ListRow>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">{message}</p>
      {addFirst ? null : addButton}
    </div>
  );
}

/** The caller's own "add" control (`renderAdd`), drawn by a component of its own: the control is handed `onAdd`, which touches the focus ref, and a render prop called inside ListEditor would read that ref while it renders. */
function AddSlot<R>({ render, onAdd }: { render: (add: (row: R) => void) => ReactNode; onAdd: (row: R) => void }) {
  return render(onAdd);
}
