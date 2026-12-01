'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { useMemo } from 'react';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { CountChip } from '@/components/status/count-chip';
import { ScanAge } from '@/components/status/scan-age';
import { EmptyState } from '@/components/ui/empty-state';
import type { DashboardCollection } from '@/lib/views/types';

const col = createDataTableColumnHelper<DashboardCollection>();
// Display only: thousands separator like the dashboard tiles (stat-tile.tsx). Sort keys below stay the raw numbers.
const num = (n: number | null | undefined) => <span className="num block text-right whitespace-nowrap">{n == null ? '' : n.toLocaleString('en-US')}</span>;

/** Built per render time: the scan-age column needs the request time from the server page (no hidden `new Date()`). */
const buildColumns = (now: Date) => col.columns([
  col.accessor('title', {
    header: 'Tên',
    cell: ({ row: { original: c } }) => (
      <div>
        {/* Clickable = chip (link-chip-classes.ts). Plain block parent: a flex parent would blockify the inline chip. */}
        <Link href={`/collections/${encodeURIComponent(c.handle)}`} title={c.title} className={LINK_CHIP_NAME}>
          {c.title}
        </Link>
        {c.via?.[0] ? <span className="block text-xs text-pretty text-foreground-muted">bubble “{c.via[0][1] ?? '–'}” trên {c.via[0][0]}</span> : null}
      </div>
    ),
  }),
  col.accessor('handle', { header: 'Handle', cell: (i) => <span className="num text-xs text-foreground-muted">{i.getValue()}</span> }),
  col.accessor((c) => c.products ?? -1, { id: 'products', header: 'Sản phẩm', cell: ({ row: { original: c } }) => num(c.products) }),
  // Right after "Sản phẩm": an unscanned row says why its counts are empty without scrolling sideways.
  col.accessor((c) => c.last_scanned_at, {
    id: 'scanned',
    header: 'Lần quét cuối',
    cell: ({ row: { original: c } }) => <ScanAge timestamp={c.scanned ? c.last_scanned_at : null} now={now} />,
  }),
  col.accessor((c) => (c.scanned ? (c.fail ?? 0) : -1), { id: 'fail', header: 'Lỗi', cell: ({ row: { original: c } }) => <span className="block text-right"><CountChip value={c.scanned ? (c.fail ?? 0) : null} tone="fail" label="lỗi" /></span> }),
  col.accessor((c) => (c.scanned ? (c.manual ?? 0) : -1), { id: 'manual', header: 'Kiểm thủ công', cell: ({ row: { original: c } }) => <span className="block text-right"><CountChip value={c.scanned ? (c.manual ?? 0) : null} tone="manual" label="cần kiểm thủ công" /></span> }),
  col.accessor((c) => (c.scanned ? (c.pending ?? 0) : -1), { id: 'pending', header: 'Ảnh chờ', cell: ({ row: { original: c } }) => <span className="block text-right"><CountChip value={c.scanned ? (c.pending ?? 0) : null} tone="plain" label="ảnh chờ" /></span> }),
  col.accessor((c) => (c.scanned && c.products ? (c.done ?? 0) / c.products : -1), {
    id: 'done',
    header: 'Tiến độ Done',
    cell: ({ row: { original: c } }) => (c.scanned ? <ProgressBar done={c.done ?? 0} total={c.products ?? 0} label={`Tiến độ Done của ${c.title}`} /> : null),
  }),
  col.display({
    id: 'live',
    header: 'Live',
    enableSorting: false,
    cell: ({ row: { original: c } }) => (
      // 36px round icon button; -mx-0.5 lets it sit in the 56px column's 32px content box. Own hover fill (I10): the row hover is --item-hover.
      <a
        href={c.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Mở ${c.title} trên lovepop.com (tab mới)`}
        className="-mx-0.5 inline-flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-foreground/8 hover:text-foreground"
      >
        <ExternalLink aria-hidden="true" className="size-4" />
      </a>
    ),
  }),
]);

const WIDTHS = { title: 280, handle: 220, products: 88, scanned: 140, fail: 80, manual: 120, pending: 88, done: 170, live: 56 };
const getId = (c: DashboardCollection) => c.handle;

/** `now`: the request time from the server page, in ms (a Date prop would not survive the server-to-client boundary as-is). */
export function CollectionsTable({ rows, now }: { rows: readonly DashboardCollection[]; now: number }) {
  const columns = useMemo(() => buildColumns(new Date(now)), [now]);
  return (
    <DataTable<DashboardCollection>
      data={rows}
      columns={columns}
      getRowId={getId}
      label="Danh sách collection"
      columnWidths={WIDTHS}
      rowHeight={56}
      stickyFirstColumn
      emptyState={<EmptyState title="Không có collection nào khớp" description="Đổi từ khóa tìm kiếm hoặc bỏ bộ lọc “Chỉ collection đã quét”." />}
    />
  );
}
