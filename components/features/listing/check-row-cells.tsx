'use client';

import { AlertTriangle, Ban, ChevronDown, ChevronRight } from 'lucide-react';
import { AutosaveNote } from '@/components/features/shared/autosave-note';
import { ResultChangedBadge } from '@/components/status/review-badge';
import { ReviewStatusSelect } from '@/components/status/review-status-select';
import { StatusBadge } from '@/components/status/status-badge';
import { REVIEW_STATUSES, type ReviewStatus } from '@/lib/checks/model';
import type { ProductRow, ProductView } from '@/lib/views/types';
import { CheckDetails } from './check-details';
import { DeferredCheckDetails } from './deferred-check-details';
import { effectiveRow, useListing } from './listing-context';

const asReview = (value: string): ReviewStatus | null => ((REVIEW_STATUSES as readonly string[]).includes(value) ? (value as ReviewStatus) : null);

/** The row with the user's edits applied. Hook: reads the listing context. */
export function useEffectiveRow(product: ProductView, row: ProductRow): ProductRow {
  const listing = useListing();
  return effectiveRow(row, listing.override(product.handle, row.item));
}

export function CheckItemCell({ row }: { row: ProductRow }) {
  return <span className="block pl-4 font-semibold text-foreground">{row.label}</span>;
}

export function CheckSiteCell({ row }: { row: ProductRow }) {
  return <span className="wrap-anywhere">{row.site_value || '–'}</span>;
}

/** The rule text and its "Chi tiết"; a row whose detail the page left out (`detail_deferred`) loads it when opened. */
export function CheckRuleCell({ handle, row }: { handle: string; row: ProductRow }) {
  return (
    <div lang="en" className="flex flex-col gap-1 text-xs text-foreground-body">
      <span className="wrap-anywhere">{row.rule_text || '–'}</span>
      {row.detail_deferred ? <DeferredCheckDetails handle={handle} item={row.item} /> : <CheckDetails row={row} />}
    </div>
  );
}

/** Status + reason, with the three reviewer-facing warnings (each in words, with an icon). */
export function CheckResultCell({ product, row }: { product: ProductView; row: ProductRow }) {
  const shown = useEffectiveRow(product, row);
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={shown.status} size="sm" />
      {shown.reason ? (
        <span lang="en" className="text-xs wrap-anywhere text-foreground-body">
          {shown.reason}
        </span>
      ) : null}
      {shown.changed_since_review ? <ResultChangedBadge /> : null}
      {shown.fixed_but_failing ? (
        <span className="inline-flex items-center gap-1.5 rounded-button bg-status-fail-bg px-2 py-0.5 text-xs font-semibold text-status-fail">
          <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0" />
          Đã đánh dấu Đã sửa nhưng lần check mới vẫn lỗi
        </span>
      ) : null}
      {shown.rule_wrong ? (
        <span className="inline-flex items-center gap-1.5 rounded-button bg-status-skipped-bg px-2 py-0.5 text-xs font-semibold text-status-skipped">
          <Ban aria-hidden="true" className="size-3.5 shrink-0" />
          Đã báo quy tắc sai
        </span>
      ) : null}
    </div>
  );
}

export function CheckReviewCell({ product, row }: { product: ProductView; row: ProductRow }) {
  const listing = useListing();
  const shown = useEffectiveRow(product, row);
  return (
    <ReviewStatusSelect
      value={asReview(shown.review_status)}
      label={`Review cho ${row.label} của ${product.title}`}
      onChange={(next) => listing.setReview(product, row, next)}
    />
  );
}

export function CheckNoteCell({ product, row }: { product: ProductView; row: ProductRow }) {
  const listing = useListing();
  const shown = useEffectiveRow(product, row);
  return <AutosaveNote value={shown.note} label={`Ghi chú cho ${row.label} của ${product.title}`} onSave={(text) => listing.setNote(product, row, text)} />;
}

/** One line per product that folds its passing checks; a real button so keyboard and screen readers can open it. */
export function SummaryCell({ product, count, expanded }: { product: ProductView; count: number; expanded: boolean }) {
  const listing = useListing();
  const Icon = expanded ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={() => listing.toggleExpanded(product.handle)}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-control pl-4 text-left text-sm font-semibold text-status-pass hover:underline"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {expanded ? `Ẩn ${count} check đạt hoặc không áp dụng` : `${count} check đạt hoặc không áp dụng, bấm để hiện`}
    </button>
  );
}
