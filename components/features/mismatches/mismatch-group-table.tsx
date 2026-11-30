'use client';

import Link from 'next/link';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import type { MismatchGroup } from '@/lib/views/types';

type Item = MismatchGroup['items'][number];
const col = createDataTableColumnHelper<Item>();

const COLUMNS = col.columns([
  col.accessor((i) => i.title ?? i.handle, {
    id: 'title',
    header: 'Sản phẩm',
    cell: ({ row: { original: i } }) => (
      <Link href={`/products/${encodeURIComponent(i.handle)}`} className="font-semibold">
        {i.title ?? i.handle}
      </Link>
    ),
  }),
  col.accessor((i) => i.sku ?? '', { id: 'sku', header: 'SKU', cell: ({ row: { original: i } }) => <span className="num">{i.sku ?? '–'}</span> }),
  col.accessor('handle', { header: 'Handle', cell: (i) => <span className="num text-xs">{i.getValue()}</span> }),
  col.display({
    id: 'collections',
    header: 'Collection',
    enableSorting: false,
    cell: ({ row: { original: i } }) => (
      <span className="flex flex-wrap gap-x-2 text-xs">
        {i.collections.length ? i.collections.map((c) => <Link key={c} href={`/collections/${encodeURIComponent(c)}`}>{c}</Link>) : '–'}
      </span>
    ),
  }),
  col.accessor('detail', { header: 'Chi tiết', enableSorting: false, cell: (i) => <span lang="en" className="text-xs">{i.getValue()}</span> }),
]);

const WIDTHS = { title: 320, sku: 120, handle: 280, collections: 240, detail: 320 };
const getId = (i: Item) => i.handle;

export function MismatchGroupTable({ group }: { group: MismatchGroup }) {
  return (
    <DataTable<Item>
      data={group.items}
      columns={COLUMNS}
      getRowId={getId}
      label={group.label}
      columnWidths={WIDTHS}
      rowHeight={52}
      emptyState={<EmptyState title="Không có sản phẩm nào trong nhóm này" />}
    />
  );
}
