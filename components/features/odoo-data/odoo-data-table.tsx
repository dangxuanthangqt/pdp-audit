'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import type { OdooRow } from './load-odoo-data';

const col = createDataTableColumnHelper<OdooRow>();
type Translate = ReturnType<typeof useTranslations<'sources.odooData.table'>>;

const price = (n: number | null) => (
  <span className="num block text-right whitespace-nowrap">{n == null ? '' : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
);
const text = (v: string | null) => <span className="text-sm wrap-anywhere">{v ?? ''}</span>;

const buildColumns = (t: Translate) => col.columns([
  col.accessor('sku', {
    header: t('columns.sku'),
    cell: ({ row: { original: r } }) => (
      <Link href={`/sources/odoo/${encodeURIComponent(r.sku)}`} title={r.sku} className={`num ${LINK_CHIP}`}>
        {r.sku}
      </Link>
    ),
  }),
  col.accessor((r) => r.name ?? '', { id: 'name', header: t('columns.name'), cell: ({ row: { original: r } }) => text(r.name) }),
  col.accessor((r) => r.configuration ?? '', { id: 'configuration', header: t('columns.configuration'), cell: ({ row: { original: r } }) => text(r.configuration) }),
  col.accessor((r) => r.retail_price ?? -1, { id: 'price', header: t('columns.price'), cell: ({ row: { original: r } }) => price(r.retail_price) }),
  col.accessor((r) => (r.active_online ? 1 : 0), { id: 'online', header: t('columns.online'), cell: ({ row: { original: r } }) => <span className="text-sm">{t(r.active_online ? 'yes' : 'no')}</span> }),
  col.accessor((r) => r.shopify_status ?? '', { id: 'status', header: t('columns.status'), cell: ({ row: { original: r } }) => text(r.shopify_status) }),
  col.accessor((r) => r.product_type ?? '', { id: 'type', header: t('columns.type'), cell: ({ row: { original: r } }) => text(r.product_type) }),
  col.accessor((r) => r.launch_date ?? '', { id: 'launch', header: t('columns.launch'), cell: ({ row: { original: r } }) => <span className="num text-xs text-muted-foreground">{r.launch_date?.slice(0, 10) ?? ''}</span> }),
]);

const WIDTHS = { sku: 130, name: 250, configuration: 170, price: 90, online: 90, status: 100, type: 190, launch: 100 };
const getId = (r: OdooRow) => r.sku;

export function OdooDataTable({ rows }: { rows: readonly OdooRow[] }) {
  const t = useTranslations('sources.odooData.table');
  const columns = useMemo(() => buildColumns(t), [t]);
  return (
    <DataTable<OdooRow>
      data={rows}
      columns={columns}
      getRowId={getId}
      label={t('label')}
      columnWidths={WIDTHS}
      alignEndColumns={['price']}
      rowHeight={48}
      stickyFirstColumn
      // The rest of the screen under the header and filters (the default 70dvh ended below the fold); on a short screen it
      // keeps a comfortable 26rem and the page scrolls instead of squeezing the table to a few rows.
      className="max-h-[max(26rem,calc(100dvh-25rem))]"
      emptyState={<EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />}
    />
  );
}
