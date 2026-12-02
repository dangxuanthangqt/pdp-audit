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
  col.accessor((r) => r.product_type ?? '', { id: 'type', header: t('columns.type'), cell: ({ row: { original: r } }) => text(r.product_type) }),
  col.accessor((r) => r.retail_price ?? -1, { id: 'price', header: t('columns.price'), cell: ({ row: { original: r } }) => price(r.retail_price) }),
  col.accessor((r) => r.shopify_status ?? '', { id: 'status', header: t('columns.status'), cell: ({ row: { original: r } }) => text(r.shopify_status) }),
  col.accessor((r) => r.launch_date ?? '', { id: 'launch', header: t('columns.launch'), cell: ({ row: { original: r } }) => <span className="num text-xs text-muted-foreground">{r.launch_date?.slice(0, 10) ?? ''}</span> }),
  col.accessor((r) => (r.active_online ? 1 : 0), { id: 'online', header: t('columns.online'), cell: ({ row: { original: r } }) => <span className="text-sm">{t(r.active_online ? 'yes' : 'no')}</span> }),
]);

const WIDTHS = { sku: 170, name: 300, configuration: 200, type: 200, price: 100, status: 120, launch: 110, online: 110 };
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
      // The rest of the screen under the header and filters (the default 70dvh ended below the fold), never under 20rem.
      className="max-h-[max(20rem,calc(100dvh-29rem))]"
      emptyState={<EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />}
    />
  );
}
