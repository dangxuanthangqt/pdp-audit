'use client';

import { FileQuestion } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { UnknownOdooValueRow } from '@/lib/views/unknown-odoo-values-read-model';
import { CreateProfileFromValueDialog } from './create-profile-from-value-dialog';
import { OdooAckDialog, type AckTarget } from './odoo-ack-dialog';
import { OdooValueActions } from './odoo-value-actions';
import type { TemplateProfile } from './template-suggestions';

const TD = 'border-b border-border px-3 py-2 align-top';
const PILL = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-foreground/5 ring-inset';
const rowKey = (r: { field: string; value: string }) => `${r.field}\u0000${r.value}`;
/** The key as an HTML attribute: the NUL of `rowKey` would come back from the browser's parser as U+FFFD, so the server's HTML would never match. */
const rowAttr = (r: { field: string; value: string }) => encodeURIComponent(rowKey(r));

interface Props {
  values: readonly UnknownOdooValueRow[];
  /** `<file>|<file date>` of the loaded Odoo products; null: no Odoo file is loaded. */
  currentSource: string | null;
  profiles: readonly TemplateProfile[];
  /** The id of the block's heading: where focus goes when no row is left to take it. */
  headingId: string;
}

/**
 * The rows of the "New Odoo values" block with what each can do (odoo-value-actions.tsx). One status line says what was done
 * ("Marked as seen: Bluey"); after a value is marked the page is refreshed and focus goes to the next row's first action (or
 * to the block's heading when none is left). Nothing is loaded yet → the block says so instead of reading as "all fine".
 */
export function OdooValuesTable({ values, currentSource, profiles, headingId }: Props) {
  const t = useTranslations('odooValues');
  const tNotes = useTranslations('rulesOdooNotes');
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [seen, setSeen] = useState<AckTarget | null>(null);
  const [create, setCreate] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const focusNext = useRef<{ next: string | null } | null>(null);
  const body = useRef<HTMLTableSectionElement>(null);

  // After the refresh brought new rows: focus the next row's first action, else the heading.
  useEffect(() => {
    const wanted = focusNext.current;
    if (!wanted) return;
    focusNext.current = null;
    const rows = Array.from(body.current?.querySelectorAll<HTMLElement>('tr[data-row-key]') ?? []);
    const target = wanted.next === null ? null : rows.find((r) => r.dataset.rowKey === wanted.next)?.querySelector<HTMLElement>('[data-actions] button, [data-actions] a');
    if (target) return target.focus();
    const heading = document.getElementById(headingId);
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }, [values, headingId]);

  function done(target: AckTarget, result: 0 | 1) {
    const at = values.findIndex((v) => rowKey(v) === rowKey(target));
    focusNext.current = { next: at >= 0 && at + 1 < values.length ? rowAttr(values[at + 1]!) : null };
    setStatus(result === 1 ? tNotes('seen.done', { value: target.value }) : tNotes('seen.already'));
    setSeen(null);
    startTransition(() => router.refresh());
  }

  if (values.length === 0) {
    return (
      <>
        <p role="status" className="text-sm text-foreground empty:hidden">{status}</p>
        {currentSource === null ? (
          <EmptyState
            title={t('block.notLoaded.title')} description={t('block.notLoaded.body')}
            action={<Link href="/sources" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('block.notLoaded.link')}</Link>}
          />
        ) : (
          <EmptyState title={t('block.empty')} />
        )}
      </>
    );
  }
  return (
    <>
      <p role="status" className="text-sm text-foreground empty:hidden">{status}</p>
      <ScrollFadeRegion label={t('block.title')}>
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr>
              <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('block.columns.field')}</th>
              <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('block.columns.value')}</th>
              <th scope="col" className={cn(TABLE_TH, 'text-right')}>{t('block.columns.products')}</th>
              <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('block.columns.note')}</th>
              <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('block.columns.actions')}</th>
            </tr>
          </thead>
          <tbody ref={body}>
            {values.map((v) => (
              <tr key={rowKey(v)} data-row-key={rowAttr(v)}>
                <td className={cn(TD, 'whitespace-nowrap')}>
                  {t(`fields.${v.field}`)}
                  <span lang="en" className="block font-mono text-xs text-muted-foreground">{v.field}</span>
                </td>
                <th scope="row" lang="en" className={cn(TD, 'min-w-44 text-left font-medium wrap-anywhere')}>{v.value}</th>
                <td className={cn(TD, 'num text-right')}>{formatInteger(v.products)}</td>
                <td className={TD}>
                  <span className="flex flex-wrap gap-1">
                    {v.withoutProfile ? (
                      <span className={cn(PILL, 'bg-status-manual-bg text-status-manual')}>
                        <FileQuestion aria-hidden="true" className="size-3.5" />
                        {t('block.noProfile')}
                      </span>
                    ) : null}
                    {v.isNew ? <span className={cn(PILL, 'bg-item-hover text-foreground/80')}>{t('block.isNew')}</span> : null}
                    {!v.current ? <span className={cn(PILL, 'bg-item-hover text-foreground/80')}>{t('block.oldOnly')}</span> : null}
                  </span>
                </td>
                <td className={TD}>
                  <OdooValueActions row={v} onSeen={() => setSeen({ field: v.field, value: v.value })} onCreate={() => setCreate(v.value)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollFadeRegion>
      <OdooAckDialog target={seen} onClose={() => setSeen(null)} onDone={done} />
      <CreateProfileFromValueDialog configuration={create} profiles={profiles} onClose={() => setCreate(null)} />
    </>
  );
}
