import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { formatTimestamp } from '@/components/features/shared/format';
import { ResultChangedBadge, ReviewBadge } from '@/components/status/review-badge';
import { StatusBadge } from '@/components/status/status-badge';
import { ROW_CLASSES } from '@/components/data-table/selection-column';
import { cn } from '@/lib/ui/cn';
import { DETAIL_PIN, DETAIL_TD, DETAIL_TH } from './detail-table-classes';
import { ScrollableArea } from './scrollable-area';
import type { ProductRow } from '@/lib/views/types';

const COLUMNS = ['check', 'checkedAt', 'current', 'review', 'reviewedAt', 'atReview'] as const;

const latest = (r: ProductRow): string => [r.checked_at, r.review_updated_at].filter(Boolean).sort().at(-1) ?? '';

/** When each check last ran and each review was last saved, newest first, with the result the review was made against. */
export function ProductHistory({ rows }: { rows: readonly ProductRow[] }) {
  const t = useTranslations('productDetail.history');
  const sorted = [...rows].sort((a, b) => latest(b).localeCompare(latest(a)));
  return (
    <Panel title={t('title')} hint={t('hint')} id="product-history">
      <ScrollableArea role="region" label={t('region')} className="relative overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{t('caption')}</caption>
          <thead>
            <tr>
              {COLUMNS.map((key, i) => (
                <th key={key} scope="col" className={cn(DETAIL_TH, i === 0 && 'sticky left-0 z-[2]')}>
                  {t(`columns.${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.item} className={ROW_CLASSES}>
                {/* Timestamps stay on one line; the pinned label wraps only when space runs out, so the table fits 1280px. */}
                <th scope="row" className={cn(DETAIL_TD, DETAIL_PIN, 'min-w-28 text-left font-medium text-foreground')}>{r.label}</th>
                <td className={cn(DETAIL_TD, 'num whitespace-nowrap')}>{formatTimestamp(r.checked_at) || '–'}</td>
                <td className={DETAIL_TD}><StatusBadge status={r.status} size="sm" /></td>
                <td className={DETAIL_TD}>
                  <span className="flex flex-wrap items-center gap-1">
                    <ReviewBadge status={r.review_status} />
                    {r.changed_since_review ? <ResultChangedBadge /> : null}
                  </span>
                </td>
                <td className={cn(DETAIL_TD, 'num whitespace-nowrap')}>{formatTimestamp(r.review_updated_at) || '–'}</td>
                <td className={DETAIL_TD}>{r.status_at_review ? <StatusBadge status={r.status_at_review} size="sm" /> : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollableArea>
    </Panel>
  );
}
