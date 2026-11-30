import Link from 'next/link';
import { formatTimestamp } from '@/components/features/shared/format';
import { Panel } from '@/components/features/shared/panel';
import { ReviewBadge } from '@/components/status/review-badge';
import { ITEM_LABEL, type CheckItem } from '@/lib/domain/check-items';
import type { ReviewStatus } from '@/lib/checks/model';
import type { RuleWrongItem } from './load-reports';

/** Rows the reviewer flagged "Quy tắc sai": the rule itself looks wrong, so Vi can decide on the rule instead of the product. */
export function RuleWrongList({ items }: { items: readonly RuleWrongItem[] }) {
  return (
    <Panel title="Quy tắc sai" hint={`${items.length} dòng`} id="rule-wrong">
      {items.length ? (
        <div role="region" aria-label="Các dòng báo quy tắc sai (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <caption className="sr-only">Các dòng được đánh dấu quy tắc sai</caption>
            <thead>
              <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
                <th scope="col" className="px-2 py-2">Sản phẩm</th>
                <th scope="col" className="px-2 py-2">Check</th>
                <th scope="col" className="px-2 py-2">Review</th>
                <th scope="col" className="px-2 py-2">Ghi chú</th>
                <th scope="col" className="px-2 py-2">Cập nhật</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={`${r.key}|${r.item}`} className="border-b border-border align-top">
                  <td className="px-2 py-2">
                    {r.handle ? <Link href={`/products/${encodeURIComponent(r.handle)}`}>{r.title ?? r.handle}</Link> : (r.title ?? '')}
                    <span className="num block text-xs text-foreground-muted">{r.key}</span>
                  </td>
                  <td lang="en" className="px-2 py-2">{ITEM_LABEL[r.item as CheckItem] ?? r.item}</td>
                  <td className="px-2 py-2"><ReviewBadge status={(r.reviewStatus as ReviewStatus | null) ?? ''} /></td>
                  <td className="px-2 py-2 wrap-anywhere">{r.note || '–'}</td>
                  <td className="num px-2 py-2 text-xs">{formatTimestamp(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-foreground-body">Chưa ai báo quy tắc sai. Đánh dấu ở cột “Quy tắc sai” trong trang chi tiết sản phẩm.</p>
      )}
    </Panel>
  );
}
