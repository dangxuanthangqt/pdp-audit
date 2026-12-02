'use client';

import { AlertTriangle, Ban, ChevronDown, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { EditRuleChip } from '@/components/features/rules-edit/rule-links/edit-rule-chip';
import { AutosaveNote } from '@/components/features/shared/autosave-note';
import { ResultChangedBadge } from '@/components/status/review-badge';
import { ReviewStatusSelect } from '@/components/status/review-status-select';
import { StatusBadge } from '@/components/status/status-badge';
import { REVIEW_STATUSES, type ReviewStatus } from '@/lib/checks/model';
import type { ProductRow, ProductView } from '@/lib/views/types';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import { CheckDetails, checkTitleDiff, IN_ROW_HOVER } from './check-details';
import { PILL } from './product-header-cells';
import { DeferredCheckDetails } from './deferred-check-details';
import { effectiveRow, useListing } from './listing-context';
import { TitleDiffText } from './title-diff-text';

const asReview = (value: string): ReviewStatus | null => ((REVIEW_STATUSES as readonly string[]).includes(value) ? (value as ReviewStatus) : null);

/** The row with the user's edits applied. Hook: reads the listing context. */
export function useEffectiveRow(product: ProductView, row: ProductRow): ProductRow {
  const listing = useListing();
  return effectiveRow(row, listing.override(product.handle, row.item));
}

export function CheckItemCell({ row }: { row: ProductRow }) {
  return <span className="block pl-4 font-medium text-foreground">{row.label}</span>;
}

/** The site value; a title that differs from Odoo marks the differing characters in place. */
export function CheckSiteCell({ row }: { row: ProductRow }) {
  const diff = checkTitleDiff(row);
  if (diff) return <TitleDiffText ops={diff} side="site" />;
  return <span className="wrap-anywhere">{row.site_value || '–'}</span>;
}

/**
 * The rule text (or the Odoo title with the expected characters marked) and its "Chi tiết" (a row whose detail the page left out,
 * `detail_deferred`, loads it when opened), then where to edit that rule when the page gave links for the row.
 */
export function CheckRuleCell({ handle, configuration, row }: { handle: string; configuration: string; row: ProductRow }) {
  const diff = checkTitleDiff(row);
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      <div lang="en" className="flex flex-col gap-1">
        {diff ? (
          <span>
            Odoo: <span className="text-foreground"><TitleDiffText ops={diff} side="odoo" /></span>
          </span>
        ) : (
          <span className="wrap-anywhere">{row.rule_text || '–'}</span>
        )}
        {row.detail_deferred ? <DeferredCheckDetails handle={handle} item={row.item} /> : <CheckDetails row={row} />}
      </div>
      <EditRuleChip configuration={configuration} item={row.item} status={row.status} />
    </div>
  );
}

/** Status + reason, with the three reviewer-facing warnings (each in words, with an icon). */
export function CheckResultCell({ product, row }: { product: ProductView; row: ProductRow }) {
  const t = useTranslations('listing.check');
  const shown = useEffectiveRow(product, row);
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={shown.status} size="sm" />
      {shown.reason ? (
        <span lang="en" className="text-xs wrap-anywhere text-muted-foreground">
          {shown.reason}
        </span>
      ) : null}
      {shown.changed_since_review ? <ResultChangedBadge /> : null}
      {shown.fixed_but_failing ? (
        <span className={cn(PILL, 'bg-status-fail-bg text-status-fail')}>
          <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0" />
          {t('fixedButFailing')}
        </span>
      ) : null}
      {shown.rule_wrong ? (
        <span className={cn(PILL, 'bg-status-skipped-bg text-status-skipped')}>
          <Ban aria-hidden="true" className="size-3.5 shrink-0" />
          {t('ruleWrong')}
        </span>
      ) : null}
    </div>
  );
}

export function CheckReviewCell({ product, row }: { product: ProductView; row: ProductRow }) {
  const t = useTranslations('listing.check');
  const listing = useListing();
  const shown = useEffectiveRow(product, row);
  return (
    <ReviewStatusSelect
      value={asReview(shown.review_status)}
      label={t('reviewLabel', { check: row.label, product: product.title })}
      onChange={(next) => listing.setReview(product, row, next)}
    />
  );
}

export function CheckNoteCell({ product, row }: { product: ProductView; row: ProductRow }) {
  const t = useTranslations('listing.check');
  const listing = useListing();
  const shown = useEffectiveRow(product, row);
  return <AutosaveNote value={shown.note} label={t('noteLabel', { check: row.label, product: product.title })} onSave={(text) => listing.setNote(product, row, text)} />;
}

/** One line per product that folds its passing checks; a real button so keyboard and screen readers can open it. */
export function SummaryCell({ product, count, expanded }: { product: ProductView; count: number; expanded: boolean }) {
  const t = useTranslations('listing.check');
  const listing = useListing();
  const Icon = expanded ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={() => listing.toggleExpanded(product.handle)}
      className={cn('ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-left text-sm font-medium text-status-pass', IN_ROW_HOVER)}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {t(expanded ? 'hidePassing' : 'showPassing', { n: count, shown: formatInteger(count) })}
    </button>
  );
}
