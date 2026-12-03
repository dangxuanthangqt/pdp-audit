'use client';

import { ArrowUpRight, List, Pencil, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Ref } from 'react';
import { historyFilterHref, sharedUnitHref, undoHref } from '@/components/features/rules-reports/rule-links';
import { Banner } from '@/components/shell/banner';
import { buttonVariants } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { sharedUnitEditHref } from '../rules-edit-routes';

interface Props {
  unit: SharedUnitName;
  changeSetId: number;
  units: number;
  focusRef: Ref<HTMLDivElement>;
}

/** After the change was written: a success banner with which change it was, and the ways on: its History row, the settings page (at this group), Edit again. */
export function SharedDoneBlock({ unit, changeSetId, units, focusRef }: Props) {
  const t = useTranslations('rulesSharedEdit.done');
  const tDone = useTranslations('rulesEdit.done');
  return (
    <div ref={focusRef} tabIndex={-1} className="outline-hidden">
      <Banner variant="success" title={t('edit')}>
        <p>{tDone('detail', { id: String(changeSetId), n: units, shown: formatInteger(units) })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={historyFilterHref({ set: changeSetId })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            {tDone('history')}
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <Link href={undoHref(changeSetId, { reason: tDone('undoReason') })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <Undo2 aria-hidden="true" />
            {tDone('undo')}
          </Link>
          <Link href={sharedUnitHref(unit)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <List aria-hidden="true" />
            {t('toList')}
          </Link>
          <Link href={sharedUnitEditHref(unit)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <Pencil aria-hidden="true" />
            {t('keepEditing')}
          </Link>
        </div>
      </Banner>
    </div>
  );
}
