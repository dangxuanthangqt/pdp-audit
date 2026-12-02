'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { LINK_CHIP, LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { createDataTableColumnHelper, DataTable } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import type { MismatchGroup } from '@/lib/views/types';

type Item = MismatchGroup['items'][number];
const col = createDataTableColumnHelper<Item>();

type Translate = ReturnType<typeof useTranslations<'mismatches.columns'>>;

const buildColumns = (t: Translate) => col.columns([
  col.accessor((i) => i.title ?? i.handle, {
    id: 'title',
    header: t('product'),
    // Same name chip as /collections (collections-table.tsx).
    cell: ({ row: { original: i } }) => (
      <Link href={`/products/${encodeURIComponent(i.handle)}`} title={i.title ?? i.handle} className={LINK_CHIP_NAME}>
        {i.title ?? i.handle}
      </Link>
    ),
  }),
  col.accessor((i) => i.sku ?? '', { id: 'sku', header: t('sku'), cell: ({ row: { original: i } }) => <span className="num">{i.sku ?? '–'}</span> }),
  col.accessor('handle', { header: t('handle'), cell: (i) => <span className="num text-xs text-muted-foreground">{i.getValue()}</span> }),
  col.display({
    id: 'collections',
    header: t('collection'),
    enableSorting: false,
    // Each chip is 24px tall so it can be hit at 375px.
    cell: ({ row: { original: i } }) => (
      <span className="flex flex-wrap gap-1 text-xs">
        {i.collections.length
          ? i.collections.map((c) => (
              <Link key={c} href={`/collections/${encodeURIComponent(c)}`} title={c} className={LINK_CHIP}>
                {c}
              </Link>
            ))
          : '–'}
      </span>
    ),
  }),
  col.accessor('detail', { header: t('detail'), enableSorting: false, cell: (i) => <span lang="en" className="text-xs">{i.getValue()}</span> }),
]);

// The pinned name column takes at most 40% of a phone screen; the rest keeps fixed widths so cells do not jump on scroll.
const WIDTHS = { title: 'min(17.5rem, 40vw)', sku: 104, handle: 220, collections: 240, detail: 280 };
const getId = (i: Item) => i.handle;

/**
 * Flat table inside its group Panel (like the tables of season-part-a.tsx): no second card shadow or radius. A hairline
 * marks the pinned name column (pinned from md) while the table is wider than its card; from 2xl the five columns fit and it goes.
 */
// Full class names (Tailwind only sees literal strings). Data rows only, and the header only when there are rows: an
// empty table gets no stray line.
const FLAT_IN_PANEL = [
  // `!`: twMerge does not dedupe the shared rounded-card / shadow-card tokens, so do not depend on CSS order.
  'rounded-none! shadow-none!',
  // From md only, like the pin itself (DataTable pins nothing under md).
  'md:[&_tr[data-row]>td:first-child]:shadow-[inset_-1px_0_0_var(--color-border)]',
  'md:[&:has(tr[data-row])_th:first-child]:shadow-[inset_-1px_0_0_var(--color-border)]',
  '2xl:[&_tr[data-row]>td:first-child]:shadow-none 2xl:[&:has(tr[data-row])_th:first-child]:shadow-none',
].join(' ');

export function MismatchGroupTable({ group }: { group: MismatchGroup }) {
  const t = useTranslations('mismatches');
  const tColumn = useTranslations('mismatches.columns');
  const columns = useMemo(() => buildColumns(tColumn), [tColumn]);
  return (
    <DataTable<Item>
      data={group.items}
      columns={columns}
      getRowId={getId}
      label={group.label}
      columnWidths={WIDTHS}
      rowHeight={52}
      stickyFirstColumn
      className={FLAT_IN_PANEL}
      emptyState={<EmptyState title={t('emptyGroup')} />}
    />
  );
}
