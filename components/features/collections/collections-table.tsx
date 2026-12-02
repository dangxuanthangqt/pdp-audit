'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { useMemo } from 'react';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { CountChip } from '@/components/status/count-chip';
import { ScanAge } from '@/components/status/scan-age';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import type { DashboardCollection } from '@/lib/views/types';

const col = createDataTableColumnHelper<DashboardCollection>();
type Translate = ReturnType<typeof useTranslations<'collections.table'>>;
// Display only: thousands separator like the dashboard tiles (stat-tile.tsx). Sort keys below stay the raw numbers.
const num = (n: number | null | undefined) => <span className="num block text-right whitespace-nowrap">{n == null ? '' : n.toLocaleString('en-US')}</span>;

/** Built per render time: the scan-age column needs the request time from the server page (no hidden `new Date()`). */
const buildColumns = (now: Date, t: Translate) => col.columns([
  col.accessor('title', {
    header: t('columns.title'),
    cell: ({ row: { original: c } }) => (
      <div>
        {/* Clickable = chip (link-chip-classes.ts). Plain block parent: a flex parent would blockify the inline chip. */}
        <Link href={`/collections/${encodeURIComponent(c.handle)}`} title={c.title} className={LINK_CHIP_NAME}>
          {c.title}
        </Link>
        {c.via?.[0] ? <span className="block text-xs text-pretty text-muted-foreground">{t('via', { label: c.via[0][1] ?? '–', parent: c.via[0][0] })}</span> : null}
      </div>
    ),
  }),
  col.accessor('handle', { header: t('columns.handle'), cell: (i) => <span className="num text-xs text-muted-foreground">{i.getValue()}</span> }),
  col.accessor((c) => c.products ?? -1, { id: 'products', header: t('columns.products'), cell: ({ row: { original: c } }) => (
    c.products_reported ? (
      <span className="block text-right">
        {num(c.products)}
        <span className="block text-xs text-muted-foreground">{t('reportedByShopify')}</span>
      </span>
    ) : num(c.products)
  ) }),
  // Right after "Sản phẩm": an unscanned row says why its counts are empty without scrolling sideways.
  col.accessor((c) => c.last_scanned_at, {
    id: 'scanned',
    header: t('columns.scanned'),
    cell: ({ row: { original: c } }) => <ScanAge timestamp={c.scanned ? c.last_scanned_at : null} now={now} />,
  }),
  col.accessor((c) => (c.scanned ? (c.fail ?? 0) : -1), { id: 'fail', header: t('columns.fail'), cell: ({ row: { original: c } }) => <span className="block text-right"><CountChip value={c.scanned ? (c.fail ?? 0) : null} tone="fail" label={t('chips.fail')} /></span> }),
  col.accessor((c) => (c.scanned ? (c.manual ?? 0) : -1), { id: 'manual', header: t('columns.manual'), cell: ({ row: { original: c } }) => <span className="block text-right"><CountChip value={c.scanned ? (c.manual ?? 0) : null} tone="manual" label={t('chips.manual')} /></span> }),
  col.accessor((c) => (c.scanned ? (c.pending ?? 0) : -1), { id: 'pending', header: t('columns.pending'), cell: ({ row: { original: c } }) => <span className="block text-right"><CountChip value={c.scanned ? (c.pending ?? 0) : null} tone="plain" label={t('chips.pending')} /></span> }),
  col.accessor((c) => (c.scanned && c.products ? (c.done ?? 0) / c.products : -1), {
    id: 'done',
    header: t('columns.done'),
    cell: ({ row: { original: c } }) => (c.scanned ? <ProgressBar done={c.done ?? 0} total={c.products ?? 0} label={t('doneProgress', { title: c.title })} /> : null),
  }),
  col.display({
    id: 'live',
    header: t('columns.live'),
    enableSorting: false,
    cell: ({ row: { original: c } }) => (
      // 36px round icon button; -mx-0.5 lets it sit in the 56px column's 32px content box. Own hover fill (I10): the row hover is --item-hover.
      <a
        href={c.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('openLive', { title: c.title })}
        className="-mx-0.5 inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
      >
        <ExternalLink aria-hidden="true" className="size-4" />
      </a>
    ),
  }),
]);

const WIDTHS = { title: 280, handle: 220, products: 88, scanned: 140, fail: 80, manual: 120, pending: 88, done: 170, live: 56 };
const getId = (c: DashboardCollection) => c.handle;
/** Count columns: their cells are right-aligned, so are their headers. */
const ALIGN_END = ['products', 'fail', 'manual', 'pending'] as const;

/**
 * `now`: the request time from the server page, in ms (a Date prop would not survive the server-to-client boundary as-is).
 * `firstUse`: nothing has been read yet (no collection and no search or filter), so the empty table says how to fill it
 * instead of "no match" (page-phase-procedure §9.2: the next step is on another page, so it gets a link).
 */
export function CollectionsTable({ rows, now, firstUse = false }: { rows: readonly DashboardCollection[]; now: number; firstUse?: boolean }) {
  const t = useTranslations('collections.table');
  const columns = useMemo(() => buildColumns(new Date(now), t), [now, t]);
  return (
    <DataTable<DashboardCollection>
      data={rows}
      columns={columns}
      getRowId={getId}
      label={t('label')}
      columnWidths={WIDTHS}
      alignEndColumns={ALIGN_END}
      rowHeight={56}
      stickyFirstColumn
      emptyState={
        firstUse ? (
          <EmptyState
            title={t('firstUse.title')}
            description={t('firstUse.description')}
            action={<Link href="/sources" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('firstUse.action')}</Link>}
          />
        ) : (
          <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
        )
      }
    />
  );
}
