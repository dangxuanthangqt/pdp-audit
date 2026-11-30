'use client';

import { CheckCircle2, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BulkActionBar, type BulkAction } from '@/components/data-table/bulk-action-bar';
import { DataTable, type RowSelectionState } from '@/components/data-table/data-table';
import { ImageLightbox } from '@/components/media/image-lightbox';
import { EmptyState } from '@/components/ui/empty-state';
import { REVIEW_STATUSES, type ReviewStatus } from '@/lib/checks/model';
import { REVIEW_META } from '@/lib/ui/review-meta';
import type { ProductView } from '@/lib/views/types';
import { SummaryCell } from './check-row-cells';
import { LISTING_COLUMNS, LISTING_COLUMN_WIDTHS } from './listing-columns';
import { ListingProvider } from './listing-context';
import { flattenListing, getListingRowId, partitionSelection, type ListingRow } from './listing-rows';
import { ProductHeaderRow } from './product-header-row';
import { useCollapsePreference } from './use-collapse-preference';
import { useListingState } from './use-listing-state';

interface ListingTableProps {
  products: readonly ProductView[];
  /** The "show Done products" filter is on: a product marked Done stays in the list. */
  showDone: boolean;
  label: string;
}

const rowLabel = (row: ListingRow): string =>
  row.kind === 'product' ? row.product.title : row.kind === 'check' ? `${row.row.label} của ${row.product.title}` : `${row.count} check đạt của ${row.product.title}`;

/** Product headers and the folded-PASS line span the row; check rows use the columns. */
const renderFullRow = (r: ListingRow) =>
  r.kind === 'product' ? <ProductHeaderRow product={r.product} /> : r.kind === 'summary' ? <SummaryCell product={r.product} count={r.count} expanded={r.expanded} /> : undefined;
const rowClassName = (r: ListingRow) => (r.kind === 'product' ? 'bg-muted/50' : undefined);

export function ListingTable({ products, showDone, label }: ListingTableProps) {
  const { collapse, setCollapse } = useCollapsePreference();
  const state = useListingState(products, showDone);
  const [selection, setSelection] = useState<RowSelectionState>({});

  const rows = useMemo(() => flattenListing(products, { collapse, expanded: state.expanded, hidden: state.hidden }), [products, collapse, state.expanded, state.hidden]);
  const selectedIds = useMemo(() => Object.keys(selection).filter((id) => selection[id]), [selection]);
  const picked = useMemo(() => partitionSelection(selectedIds, rows), [selectedIds, rows]);
  const selectedCount = picked.checks.length + picked.products.length;

  const actions: BulkAction[] = [];
  if (picked.checks.length > 0) {
    const targets = picked.checks.map((r) => ({ product: r.product, row: r.row }));
    for (const status of REVIEW_STATUSES) {
      actions.push({ id: `review-${status}`, label: `Review: ${REVIEW_META[status].label} (${targets.length} dòng)`, icon: Wrench, onAction: () => state.bulkReview(targets, status as ReviewStatus) });
    }
    actions.push({ id: 'review-clear', label: 'Xóa review', variant: 'ghost', onAction: () => state.bulkReview(targets, '') });
  }
  if (picked.products.length > 0) {
    const handles = picked.products.map((r) => r.product.handle);
    actions.push({ id: 'done', label: `Đánh dấu Done (${handles.length} sản phẩm)`, icon: CheckCircle2, variant: 'default', onAction: () => state.bulkDone(handles) });
  }

  const images = useMemo(() => {
    const product = state.image ? products.find((p) => p.handle === state.image!.handle) : undefined;
    return product ? product.images.map((src, i) => ({ src, alt: `${product.title}, ảnh ${i + 1}` })) : [];
  }, [state.image, products]);

  return (
    <ListingProvider value={state.actions}>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-h-11 items-center gap-2">
          <input id="collapse-pass" type="checkbox" checked={collapse} onChange={(e) => setCollapse(e.target.checked)} className="size-[18px] accent-primary" />
          <label htmlFor="collapse-pass" className="text-sm font-semibold text-foreground">
            Thu gọn các dòng đạt
          </label>
        </div>
        <DataTable<ListingRow>
          data={rows}
          columns={LISTING_COLUMNS}
          getRowId={getListingRowId}
          getRowLabel={rowLabel}
          label={label}
          enableSelection
          rowSelection={selection}
          onRowSelectionChange={setSelection}
          columnWidths={LISTING_COLUMN_WIDTHS}
          renderFullRow={renderFullRow}
          getRowClassName={rowClassName}
          stickyFirstColumn
          rowHeight={64}
          emptyState={<EmptyState title="Không có sản phẩm nào khớp bộ lọc" description="Bỏ bớt bộ lọc hoặc bấm Xóa bộ lọc." />}
        />
        <BulkActionBar selectedCount={selectedCount} actions={actions} onClear={() => setSelection({})} />
      </div>
      <ImageLightbox images={images} index={state.image?.index ?? null} onIndexChange={(i) => state.setImage(i === null || !state.image ? null : { handle: state.image.handle, index: i })} />
    </ListingProvider>
  );
}
