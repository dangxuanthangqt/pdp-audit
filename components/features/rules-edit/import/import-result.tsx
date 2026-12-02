'use client';

import { ArrowUpRight, FileUp } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Ref } from 'react';
import { historyFilterHref } from '@/components/features/rules-reports/rule-links';
import { Banner } from '@/components/shell/banner';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import type { DoneInfo } from './import-flow-state';

/**
 * Step 4 once applied: a success banner (it is already a polite status and is on screen, so no toast says it twice), which
 * change it was, that the data was backed up first, the way to the History row, and the way to import another file. No undo
 * button and no promise of one here: undoing is the History screen's job (phase 08).
 */
export function ImportResult({ done, focusRef, onAnother }: { done: DoneInfo; focusRef: Ref<HTMLDivElement>; onAnother: () => void }) {
  const t = useTranslations('rulesEdit.done');
  return (
    // The wrapper takes the focus after the apply (the banner itself is not focusable).
    <div ref={focusRef} tabIndex={-1} className="outline-hidden">
      <Banner variant="success" title={t('title')}>
        <p>{t('detail', { id: String(done.changeSetId), n: done.units, shown: formatInteger(done.units) })}</p>
        {done.backup ? <p>{t('backup')}</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={historyFilterHref({ set: done.changeSetId })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            {t('history')}
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <Button variant="secondary" size="sm" onClick={onAnother}>
            <FileUp aria-hidden="true" />
            {t('another')}
          </Button>
        </div>
      </Banner>
    </div>
  );
}
