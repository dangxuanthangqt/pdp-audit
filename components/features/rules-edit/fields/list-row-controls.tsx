'use client';

import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export type RowAction = 'up' | 'down' | 'remove';

interface ListRowControlsProps {
  /** Name of the list, for the buttons' names ("Chuyển dòng 3 của Các pack lên"). */
  list: string;
  /** 1-based position. */
  n: number;
  count: number;
  /** A map has no order: no Up and Down. */
  reorder: boolean;
  onAction: (action: RowAction) => void;
}

/**
 * Up, Down and Delete of one row: real buttons with names that say which row and which list. At the first and last row the
 * button is `aria-disabled` and not `disabled`, so the focus stays on the button just pressed and it can be pressed again.
 */
export function ListRowControls({ list, n, count, reorder, onAction }: ListRowControlsProps) {
  const t = useTranslations('rulesProfileEdit.list');
  const press = (action: RowAction, blocked: boolean) => () => {
    if (!blocked) onAction(action);
  };
  const first = n === 1;
  const last = n === count;
  return (
    <div className="flex shrink-0 items-center gap-1">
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
      <Button variant="ghost" size="icon" data-act="remove" title={t('remove')} aria-label={t('removeLabel', { n, list })} onClick={press('remove', false)}>
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  );
}
