'use client';

import { ArrowUpRight, List, Pencil, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Ref } from 'react';
import { historyFilterHref, undoHref } from '@/components/features/rules-reports/rule-links';
import { Banner } from '@/components/shell/banner';
import { buttonVariants } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';

export interface DoneView {
  kind: 'edit' | 'new' | 'delete';
  changeSetId: number;
  units: number;
  /** The code of the profile after the change (where "Edit again" and the list anchor go); null after a delete. */
  slug: string | null;
}

/**
 * After the change was written: a success banner (a polite status already, so no toast says it twice) with which change it
 * was, and the ways on: the History row of it, the list of profiles (at the profile), and Edit again (not after a delete).
 * Undo is a shortcut to the screen that reviews an undo (reason filled in, the person still reviews and confirms); no
 * sentence about when the checks use the new rules: it is not shown by the app.
 */
export function ProfileDoneBlock({ done, focusRef }: { done: DoneView; focusRef: Ref<HTMLDivElement> }) {
  const t = useTranslations('rulesProfileEdit.done');
  const tDone = useTranslations('rulesEdit.done');
  return (
    <div ref={focusRef} tabIndex={-1} className="outline-hidden">
      <Banner variant="success" title={t(done.kind)}>
        <p>{tDone('detail', { id: String(done.changeSetId), n: done.units, shown: formatInteger(done.units) })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={historyFilterHref({ set: done.changeSetId })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            {tDone('history')}
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <Link href={undoHref(done.changeSetId, { reason: tDone('undoReason') })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <Undo2 aria-hidden="true" />
            {tDone('undo')}
          </Link>
          <Link href={done.slug ? `/rules#${done.slug}` : '/rules'} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <List aria-hidden="true" />
            {t('toList')}
          </Link>
          {done.slug ? (
            <Link href={`/rules/product-types/${done.slug}/edit`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              <Pencil aria-hidden="true" />
              {t('keepEditing')}
            </Link>
          ) : null}
        </div>
      </Banner>
    </div>
  );
}
