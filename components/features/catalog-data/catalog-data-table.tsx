'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { formatTimestamp } from '@/components/features/shared/format';
import { EmptyState } from '@/components/ui/empty-state';
import { LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import type { CatalogRow } from './load-catalog-data';

const col = createDataTableColumnHelper<CatalogRow>();
type Translate = ReturnType<typeof useTranslations<'sources.catalogData.table'>>;

const text = (v: string | null) => <span className="text-sm wrap-anywhere">{v ?? ''}</span>;

const buildColumns = (t: Translate) => col.columns([
  col.accessor((r) => r.title ?? r.handle, {
    id: 'title',
    header: t('columns.title'),
    cell: ({ row: { original: r } }) => (
      // The product page (checks, Odoo record, collections that list it) is the same one a collection opens.
      <Link href={`/products/${encodeURIComponent(r.handle)}`} title={r.title ?? r.handle} className={LINK_CHIP_NAME}>
        {r.title ?? r.handle}
      </Link>
    ),
  }),
  col.accessor((r) => r.sku ?? '', { id: 'sku', header: t('columns.sku'), cell: ({ row: { original: r } }) => <span className="num text-xs">{r.sku ?? ''}</span> }),
  col.accessor((r) => r.price ?? -1, {
    id: 'price',
    header: t('columns.price'),
    cell: ({ row: { original: r } }) => (
      <span className="num block text-right whitespace-nowrap">{r.price == null ? '' : r.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    ),
  }),
  col.accessor((r) => (r.available === null ? -1 : r.available ? 1 : 0), {
    id: 'available',
    header: t('columns.available'),
    cell: ({ row: { original: r } }) => <span className="text-sm">{r.available === null ? '' : t(r.available ? 'yes' : 'no')}</span>,
  }),
  col.accessor((r) => r.product_type ?? '', { id: 'type', header: t('columns.type'), cell: ({ row: { original: r } }) => text(r.product_type) }),
  col.accessor((r) => r.handle, { id: 'handle', header: t('columns.handle'), cell: ({ row: { original: r } }) => <span className="num text-xs text-muted-foreground wrap-anywhere">{r.handle}</span> }),
  col.accessor((r) => r.last_seen_at ?? '', { id: 'seen', header: t('columns.seen'), cell: ({ row: { original: r } }) => <span className="num text-xs text-muted-foreground whitespace-nowrap">{formatTimestamp(r.last_seen_at)}</span> }),
]);

const WIDTHS = { title: 320, sku: 110, price: 90, available: 100, type: 170, handle: 260, seen: 140 };
const getId = (r: CatalogRow) => r.handle;

export function CatalogDataTable({ rows, className = 'max-h-[max(26rem,calc(100dvh-25rem))]' }: { rows: readonly CatalogRow[]; className?: string }) {
  const t = useTranslations('sources.catalogData.table');
  const columns = useMemo(() => buildColumns(t), [t]);
  return (
    <DataTable<CatalogRow>
      data={rows}
      columns={columns}
      getRowId={getId}
      label={t('label')}
      columnWidths={WIDTHS}
      alignEndColumns={['price']}
      rowHeight={48}
      stickyFirstColumn
      // Default sizing = the Odoo table's: the rest of the screen, never under 26rem. A page with more above passes its own.
      className={className}
      emptyState={<EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />}
    />
  );
}
