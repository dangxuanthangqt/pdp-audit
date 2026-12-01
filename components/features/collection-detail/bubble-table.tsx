import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { CountChip } from '@/components/status/count-chip';
import { ScanAge } from '@/components/status/scan-age';
import { formatInteger } from '@/i18n/format-integer';
import type { ChildRow } from '@/lib/views/types';

interface BubbleTableProps {
  items: readonly ChildRow[];
  source: 'page' | 'manual' | null;
  parentTitle: string;
  /** Request time from the server page, for the scan age (DataFreshness rule: no hidden `new Date()`). */
  now: Date;
}

/** "Bubble X on Y": the sub-collections shown as round links on the collection page, with their own counts once scanned. */
export function BubbleTable({ items, source, parentTitle, now }: BubbleTableProps) {
  const t = useTranslations('collectionDetail.bubbles');
  const tScan = useTranslations('common.scanAge');
  if (!items.length) return null;
  return (
    <details open className="rounded-card bg-surface p-4 shadow-card sm:p-5">
      <summary className="-mx-1 flex min-h-8 w-fit cursor-pointer list-none items-center gap-1.5 rounded-button px-1 font-heading font-semibold text-heading transition-colors hover:bg-foreground/8 [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 transition-transform motion-reduce:transition-none [details[open]>summary>&]:rotate-90" />
        {t('heading', { parent: parentTitle, shown: formatInteger(items.length) })}
        {source === 'manual' ? <span className="ml-2 text-sm font-normal text-foreground-muted">{t('manual')}</span> : null}
      </summary>
      <div className="relative mt-3 overflow-x-auto" role="region" aria-label={t('region')} tabIndex={0}>
        <table className="w-full min-w-[40rem] border-collapse text-sm [&_.num]:tabular-nums">
          <caption className="sr-only">{t('caption', { parent: parentTitle })}</caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground [&>th]:px-3 [&>th]:py-2.5 [&>th]:font-medium">
              <th scope="col" className="px-2 py-2">{t('columns.bubble')}</th>
              <th scope="col" className="px-2 py-2">{t('columns.collection')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('columns.products')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('columns.fail')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('columns.manual')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('columns.pending')}</th>
              <th scope="col" className="px-2 py-2">{t('columns.scanned')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((k) => (
              <tr key={k.handle} className="border-b border-border last:border-0 [&>td]:px-3 [&>td]:py-2.5">
                <td className="px-2 py-2">{k.label ?? '–'}</td>
                <td className="px-2 py-2">
                  <Link href={`/collections/${encodeURIComponent(k.handle)}`} className={`num ${LINK_CHIP}`}>
                    {k.handle}
                  </Link>
                </td>
                {k.scanned ? (
                  <>
                    <td className="num px-2 py-2 text-right">{k.products ?? 0}</td>
                    <td className="px-2 py-2 text-right"><CountChip value={k.fail ?? 0} tone="fail" label={t('chips.fail')} /></td>
                    <td className="px-2 py-2 text-right"><CountChip value={k.manual ?? 0} tone="manual" label={t('chips.manual')} /></td>
                    <td className="px-2 py-2 text-right"><CountChip value={k.pending ?? 0} tone="plain" label={t('chips.pending')} /></td>
                    <td className="px-2 py-2"><ScanAge timestamp={k.last_scanned_at} now={now} /></td>
                  </>
                ) : (
                  <td colSpan={5} className="px-2 py-2 text-foreground-muted">
                    {tScan('never')}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
