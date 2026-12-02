'use client';

import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { StatusBadge } from '@/components/status/status-badge';
import { LINK_CHIP_EXTERNAL, LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import { ITEM_LABEL, isCheckItem } from '@/lib/domain/check-items';
import { cn } from '@/lib/ui/cn';
import type { PreviewProductView, PreviewRowView } from './preview-rows-view';

const TD = 'border-b border-border px-3 py-2 align-top';
const REASON = 'mt-1 text-xs text-pretty text-muted-foreground wrap-anywhere';

/** A status and, under it, the reason the checker gave (English, as everywhere else in the app). */
function Outcome({ status, reason }: { status: string; reason: string }) {
  return (
    <>
      <StatusBadge status={status} size="sm" />
      {reason ? <p lang="en" className={REASON}>{reason}</p> : null}
    </>
  );
}

function ProductCell({ product, rowSpan }: { product: PreviewProductView; rowSpan: number }) {
  const tImpact = useTranslations('rulesEdit.impact');
  const name = product.title ?? product.handle;
  return (
    <th scope="rowgroup" rowSpan={rowSpan} className={cn(TD, 'w-36 max-w-36 bg-surface text-left font-normal sm:w-56 sm:max-w-56')}>
      <Link href={`/products/${encodeURIComponent(product.handle)}`} target="_blank" rel="noreferrer" title={name} className={cn(LINK_CHIP_NAME, LINK_CHIP_EXTERNAL)}>
        <span className="min-w-0 truncate">{name}</span>
        <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
      </Link>
      {product.done ? <span className="mt-1 block text-xs text-muted-foreground">{tImpact('doneTag')}</span> : null}
    </th>
  );
}

function CheckRow({ row, first, product, rowSpan }: { row: PreviewRowView; first: boolean; product: PreviewProductView; rowSpan: number }) {
  const t = useTranslations('rulesPreview');
  const label = isCheckItem(row.item) ? ITEM_LABEL[row.item] : row.item;
  return (
    <tr className={cn(row.changed && 'bg-primary-light')}>
      {first ? <ProductCell product={product} rowSpan={rowSpan} /> : null}
      <td className={TD}><span lang="en">{label}</span></td>
      <td className={TD}><Outcome status={row.before.status} reason={row.before.reason} /></td>
      <td className={TD}>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={row.after.status} size="sm" />
          {row.changed ? <span className="rounded-full border border-primary/40 px-1.5 text-xs font-medium text-primary">{t('changed')}</span> : null}
        </div>
        {/* An unchanged row says its reason once, under "Now". */}
        {row.changed && row.after.reason ? <p lang="en" className={REASON}>{row.after.reason}</p> : null}
      </td>
    </tr>
  );
}

/** One product: its rows to read, or one quiet line when every check passes or is skipped and nothing changes. */
function ProductRows({ product }: { product: PreviewProductView }) {
  const t = useTranslations('rulesPreview');
  if (product.rows.length === 0) {
    return (
      <tbody>
        <tr>
          <ProductCell product={product} rowSpan={1} />
          <td colSpan={3} className={cn(TD, 'text-muted-foreground')}>{t('quiet', { n: product.quiet, shown: formatInteger(product.quiet) })}</td>
        </tr>
      </tbody>
    );
  }
  return (
    <tbody>
      {product.rows.map((row, i) => <CheckRow key={row.item} row={row} first={i === 0} product={product} rowSpan={product.rows.length} />)}
    </tbody>
  );
}

/** The sample products and their checks: now, after the change, and "Changed" on a tinted row when they differ. */
export function LiveSamplePreviewTable({ products }: { products: readonly PreviewProductView[] }) {
  const t = useTranslations('rulesPreview');
  return (
    <ScrollFadeRegion label={t('tableLabel')}>
      <table className="w-full min-w-160 border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('columns.product')}</th>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('columns.item')}</th>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('columns.before')}</th>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('columns.after')}</th>
          </tr>
        </thead>
        {products.map((p) => <ProductRows key={p.handle} product={p} />)}
      </table>
    </ScrollFadeRegion>
  );
}
