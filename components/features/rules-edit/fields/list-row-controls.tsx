'use client';

import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export type RowAction = 'up' | 'down' | 'remove';

interface ListRowControlsProps {
  /** The id of the row these buttons belong to: `data-controls`, so the focus finds this row's own buttons and not those of a list inside it. */
  rid: string;
  /** Name of the list, for the buttons' names ("Chuyển dòng 3 của Các pack lên"). */
  list: string;
  /** 1-based position. */
  n: number;
  count: number;
  /** A map has no order: no Up and Down. */
  reorder: boolean;
  /** A row the list cannot lose (a required Odoo column) has no Delete. Default true. */
  removable?: boolean;
  onAction: (action: RowAction) => void;
}

/**
 * Up, Down and Delete of one row: real buttons with names that say which row and which list. At the first and last row the
 * button is `aria-disabled` and not `disabled`, so the focus stays on the button just pressed and it can be pressed again.
 */
export function ListRowControls({ rid, list, n, count, reorder, removable = true, onAction }: ListRowControlsProps) {
  const t = useTranslations('rulesProfileEdit.list');
  const press = (action: RowAction, blocked: boolean) => () => {
    if (!blocked) onAction(action);
  };
  const first = n === 1;
  const last = n === count;
  return (
    <div data-controls={rid} className="flex shrink-0 items-center gap-1">
      {reorder ? (
        <>
          <Button variant="ghost" size="icon" data-act="up" title={t('up')} aria-label={t('moveUp', { n, list })} aria-disabled={first || undefined} className={first ? 'opacity-50' : undefined} onClick={press('up', first)}>
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" data-act="down" title={t('down')} aria-label={t('moveDown', { n, list })} aria-disabled={last || undefined} className={last ? 'opacity-50' : undefined} onClick={press('down', last)}>
            <ArrowDown aria-hidden="true" />
          </Button>
        </>
      ) : null}
      {removable ? (
        <Button variant="ghost" size="icon" data-act="remove" title={t('remove')} aria-label={t('removeLabel', { n, list })} onClick={press('remove', false)}>
          <Trash2 aria-hidden="true" />
        </Button>
      ) : (
        // Same width as the Delete button, so the fields of this row line up with the rows that have one.
        <span aria-hidden="true" className="size-11 shrink-0 md:size-10" />
      )}
    </div>
  );
}
