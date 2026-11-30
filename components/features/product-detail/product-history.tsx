import { Panel } from '@/components/features/shared/panel';
import { formatTimestamp } from '@/components/features/shared/format';
import { ResultChangedBadge, ReviewBadge } from '@/components/status/review-badge';
import { StatusBadge } from '@/components/status/status-badge';
import type { ProductRow } from '@/lib/views/types';

const latest = (r: ProductRow): string => [r.checked_at, r.review_updated_at].filter(Boolean).sort().at(-1) ?? '';

/** When each check last ran and each review was last saved, newest first, with the result the review was made against. */
export function ProductHistory({ rows }: { rows: readonly ProductRow[] }) {
  const sorted = [...rows].sort((a, b) => latest(b).localeCompare(latest(a)));
  return (
    <Panel title="Lịch sử" hint="lần check gần nhất và lần review gần nhất của từng dòng" id="product-history">
      <div role="region" aria-label="Lịch sử check (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <caption className="sr-only">Lịch sử check và review</caption>
          <thead>
            <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
              <th scope="col" className="px-2 py-2">Check</th>
              <th scope="col" className="px-2 py-2">Check lúc</th>
              <th scope="col" className="px-2 py-2">Kết quả hiện tại</th>
              <th scope="col" className="px-2 py-2">Review</th>
              <th scope="col" className="px-2 py-2">Review lúc</th>
              <th scope="col" className="px-2 py-2">Kết quả lúc review</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.item} className="border-b border-border">
                <th scope="row" className="px-2 py-2 text-left font-semibold text-foreground">{r.label}</th>
                <td className="num px-2 py-2">{formatTimestamp(r.checked_at) || '–'}</td>
                <td className="px-2 py-2"><StatusBadge status={r.status} size="sm" /></td>
                <td className="px-2 py-2">
                  <span className="flex flex-wrap items-center gap-1">
                    <ReviewBadge status={r.review_status} />
                    {r.changed_since_review ? <ResultChangedBadge /> : null}
                  </span>
                </td>
                <td className="num px-2 py-2">{formatTimestamp(r.review_updated_at) || '–'}</td>
                <td className="px-2 py-2">{r.status_at_review ? <StatusBadge status={r.status_at_review} size="sm" /> : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
