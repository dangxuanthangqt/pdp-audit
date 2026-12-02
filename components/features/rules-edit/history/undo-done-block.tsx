'use client';

import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Ref } from 'react';
import { historyFilterHref } from '@/components/features/rules-reports/rule-links';
import { Banner } from '@/components/shell/banner';
import { buttonVariants } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';

export interface UndoDone {
  /** The change set the undo wrote. */
  changeSetId: number;
  /** Units put back. */
  units: number;
  /** The backup made before (null: none was reported). */
  backup: string | null;
}

/**
 * After the undo was written: a success banner (a polite status already, so no toast says it twice), the change set it
 * wrote, that the app backed up the data first (not that it can be restored from it: old backups are removed), and the ways
 * on. The wrapper takes the focus. No sentence about when the checks use the rules again: the app shows none.
 */
export function UndoDoneBlock({ undoneId, done, focusRef }: { undoneId: number; done: UndoDone; focusRef: Ref<HTMLDivElement> }) {
  const t = useTranslations('rulesUndo.done');
  return (
    <div ref={focusRef} tabIndex={-1} className="outline-hidden">
      <Banner variant="success" title={t('title', { id: String(undoneId) })}>
        <p>{t('detail', { newId: String(done.changeSetId), units: done.units, shown: formatInteger(done.units) })}</p>
        {done.backup ? <p>{t('backup')}</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={historyFilterHref({ set: done.changeSetId })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            {t('history')}
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <Link href={historyFilterHref({})} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('toHistory')}</Link>
        </div>
      </Banner>
    </div>
  );
}
