'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { formatTimestamp } from '@/components/features/shared/format';
import { CountChip } from '@/components/status/count-chip';
import { EmptyState } from '@/components/ui/empty-state';
import type { DashboardCollection } from '@/lib/views/types';

const col = createDataTableColumnHelper<DashboardCollection>();
// Display only: thousands separator like the dashboard tiles (stat-tile.tsx). Sort keys below stay the raw numbers.
const num = (n: number | null | undefined) => <span className="num block text-right whitespace-nowrap">{n == null ? '' : n.toLocaleString('en-US')}</span>;

const COLUMNS = col.columns([
  col.accessor('title', {
    header: 'Tên',
    cell: ({ row: { original: c } }) => (
      <div className="flex flex-col">
        {/* py-0.5 lifts the hit area to 24px on a one-line name (probe P4–P17, 375px). */}
        <Link href={`/collections/${encodeURIComponent(c.handle)}`} className="inline-block self-start py-0.5 font-medium text-pretty hover:underline">
          {c.title}
        </Link>
        {c.via?.[0] ? <span className="text-xs text-pretty text-foreground-muted">bubble “{c.via[0][1] ?? '–'}” trên {c.via[0][0]}</span> : null}
      </div>
    ),
  }),
  col.accessor('handle', { header: 'Handle', cell: (i) => <span className="num text-xs text-foreground-muted">{i.getValue()}</span> }),
  col.accessor((c) => c.products ?? -1, { id: 'products', header: 'Sản phẩm', cell: ({ row: { original: c } }) => num(c.products) }),
  // Right after "Sản phẩm": an unscanned row says why its counts are empty without scrolling sideways.
  col.accessor((c) => c.last_scanned_at, {
    id: 'scanned',
    header: 'Lần quét cuối',
    cell: ({ row: { original: c } }) =>
      c.scanned ? (
        <span className="num text-xs whitespace-nowrap">{formatTimestamp(c.last_scanned_at)}</span>
      ) : (
        <span className="text-xs whitespace-nowrap text-foreground-muted">Chưa quét</span>
      ),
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

export function CollectionsTable({ rows }: { rows: readonly DashboardCollection[] }) {
  return (
    <DataTable<DashboardCollection>
      data={rows}
      columns={COLUMNS}
      getRowId={getId}
      label="Danh sách collection"
      columnWidths={WIDTHS}
      rowHeight={56}
      stickyFirstColumn
      emptyState={<EmptyState title="Không có collection nào khớp" description="Đổi từ khóa tìm kiếm hoặc bỏ bộ lọc “Chỉ collection đã quét”." />}
    />
  );
}
