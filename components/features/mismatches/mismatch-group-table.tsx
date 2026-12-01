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
    // Same name link as /collections (collections-table.tsx): medium weight, underline on hover only.
    cell: ({ row: { original: i } }) => (
      <Link href={`/products/${encodeURIComponent(i.handle)}`} className="font-medium text-pretty hover:underline">
        {i.title ?? i.handle}
      </Link>
    ),
  }),
  col.accessor((i) => i.sku ?? '', { id: 'sku', header: 'SKU', cell: ({ row: { original: i } }) => <span className="num">{i.sku ?? '–'}</span> }),
  col.accessor('handle', { header: 'Handle', cell: (i) => <span className="num text-xs text-muted-foreground">{i.getValue()}</span> }),
  col.display({
    id: 'collections',
    header: 'Collection',
    enableSorting: false,
    // Each link is 24px tall (py-1) so it can be hit at 375px; -my-1 gives the row back the padding of the first and last line.
    cell: ({ row: { original: i } }) => (
      <span className="-my-1 flex flex-wrap gap-x-3 text-xs">
        {i.collections.length
          ? i.collections.map((c) => (
              <Link key={c} href={`/collections/${encodeURIComponent(c)}`} className="inline-block py-1 hover:underline">
                {c}
              </Link>
            ))
          : '–'}
      </span>
    ),
  }),
  col.accessor('detail', { header: 'Chi tiết', enableSorting: false, cell: (i) => <span lang="en" className="text-xs">{i.getValue()}</span> }),
]);

// The pinned name column takes at most 40% of a phone screen; the rest keeps fixed widths so cells do not jump on scroll.
const WIDTHS = { title: 'min(17.5rem, 40vw)', sku: 104, handle: 220, collections: 240, detail: 280 };
const getId = (i: Item) => i.handle;

/**
 * Flat table inside its group Panel (like the tables of season-part-a.tsx): no second card shadow or radius. A hairline
 * marks the pinned name column while the table is wider than its card; from 2xl the five columns fit and it goes.
 */
// Full class names (Tailwind only sees literal strings). Data rows only, and the header only when there are rows: an
// empty table gets no stray line.
const FLAT_IN_PANEL = [
  // `!`: twMerge does not dedupe the shared rounded-card / shadow-card tokens, so do not depend on CSS order.
  'rounded-none! shadow-none!',
  '[&_tr[data-row]>td:first-child]:shadow-[inset_-1px_0_0_var(--color-border)]',
  '[&:has(tr[data-row])_th:first-child]:shadow-[inset_-1px_0_0_var(--color-border)]',
  '2xl:[&_tr[data-row]>td:first-child]:shadow-none 2xl:[&:has(tr[data-row])_th:first-child]:shadow-none',
].join(' ');

export function MismatchGroupTable({ group }: { group: MismatchGroup }) {
  return (
    <DataTable<Item>
      data={group.items}
      columns={COLUMNS}
      getRowId={getId}
      label={group.label}
      columnWidths={WIDTHS}
      rowHeight={52}
      stickyFirstColumn
      className={FLAT_IN_PANEL}
      emptyState={<EmptyState title="Không có sản phẩm nào trong nhóm này" />}
    />
  );
}
