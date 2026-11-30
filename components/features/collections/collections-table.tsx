'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { formatTimestamp } from '@/components/features/shared/format';
import { EmptyState } from '@/components/ui/empty-state';
import type { DashboardCollection } from '@/lib/views/types';

const col = createDataTableColumnHelper<DashboardCollection>();
const num = (n: number | null | undefined) => <span className="num block text-right">{n ?? ''}</span>;

const COLUMNS = col.columns([
  col.accessor('title', {
    header: 'Tên',
    cell: ({ row: { original: c } }) => (
      <div className="flex flex-col">
        <Link href={`/collections/${encodeURIComponent(c.handle)}`} className="font-semibold">
          {c.title}
        </Link>
        {c.via?.[0] ? <span className="text-xs text-foreground-muted">bubble “{c.via[0][1] ?? '–'}” trên {c.via[0][0]}</span> : null}
      </div>
    ),
  }),
  col.accessor('handle', { header: 'Handle', cell: (i) => <span className="num text-xs text-foreground-muted">{i.getValue()}</span> }),
  col.accessor((c) => c.products ?? -1, { id: 'products', header: 'Sản phẩm', cell: ({ row: { original: c } }) => num(c.products) }),
  col.accessor((c) => (c.scanned ? (c.fail ?? 0) : -1), { id: 'fail', header: 'Lỗi', cell: ({ row: { original: c } }) => num(c.scanned ? (c.fail ?? 0) : null) }),
  col.accessor((c) => (c.scanned ? (c.manual ?? 0) : -1), { id: 'manual', header: 'Kiểm thủ công', cell: ({ row: { original: c } }) => num(c.scanned ? (c.manual ?? 0) : null) }),
  col.accessor((c) => (c.scanned ? (c.pending ?? 0) : -1), { id: 'pending', header: 'Ảnh chờ', cell: ({ row: { original: c } }) => num(c.scanned ? (c.pending ?? 0) : null) }),
  col.accessor((c) => (c.scanned && c.products ? (c.done ?? 0) / c.products : -1), {
    id: 'done',
    header: 'Tiến độ Done',
    cell: ({ row: { original: c } }) => (c.scanned ? <ProgressBar done={c.done ?? 0} total={c.products ?? 0} label={`Tiến độ Done của ${c.title}`} /> : null),
  }),
  col.accessor((c) => c.last_scanned_at, {
    id: 'scanned',
    header: 'Lần quét cuối',
    cell: ({ row: { original: c } }) => (c.scanned ? <span className="num text-xs">{formatTimestamp(c.last_scanned_at)}</span> : <span className="text-xs text-foreground-muted">Chưa quét</span>),
  }),
  col.display({
    id: 'live',
    header: 'Live',
    enableSorting: false,
    cell: ({ row: { original: c } }) => (
      <a href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`Mở ${c.title} trên lovepop.com (tab mới)`} className="inline-flex size-9 items-center justify-center">
        <ExternalLink aria-hidden="true" className="size-4" />
      </a>
    ),
  }),
]);

const WIDTHS = { title: 280, handle: 220, products: 100, fail: 80, manual: 120, pending: 90, done: 170, scanned: 150, live: 60 };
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
      emptyState={<EmptyState title="Không có collection nào khớp" description="Đổi từ khóa tìm kiếm hoặc bỏ bộ lọc “Chỉ collection đã quét”." />}
    />
  );
}
