import Link from 'next/link';
import { LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { formatTimestamp } from '@/components/features/shared/format';
import { Panel } from '@/components/features/shared/panel';
import { ReviewBadge } from '@/components/status/review-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ITEM_LABEL, type CheckItem } from '@/lib/domain/check-items';
import type { ReviewStatus } from '@/lib/checks/model';
import type { RuleWrongItem } from './load-reports';

const TH = `${TABLE_TH} text-left`;
const TD = 'px-3 py-2';

/** Rows the reviewer flagged "Quy tắc sai": the rule itself looks wrong, so Vi can decide on the rule instead of the product. */
export function RuleWrongList({ items }: { items: readonly RuleWrongItem[] }) {
  return (
    <Panel title="Quy tắc sai" hint={`${items.length} dòng`} id="rule-wrong">
      {items.length ? (
        <ScrollFadeRegion label="Các dòng báo quy tắc sai (cuộn ngang nếu thiếu chỗ)">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <caption className="sr-only">Các dòng được đánh dấu quy tắc sai</caption>
            <thead>
              <tr>
                <th scope="col" className={TH}>Sản phẩm</th>
                <th scope="col" className={TH}>Check</th>
                <th scope="col" className={TH}>Review</th>
                <th scope="col" className={TH}>Ghi chú</th>
                <th scope="col" className={TH}>Cập nhật</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={`${r.key}|${r.item}`} className="border-b border-border align-top last:border-b-0">
                  <td className={TD}>
                    {r.handle ? (
                      <Link href={`/products/${encodeURIComponent(r.handle)}`} title={r.title ?? r.handle} className={LINK_CHIP_NAME}>{r.title ?? r.handle}</Link>
                    ) : (
                      <span className="font-medium text-foreground">{r.title ?? ''}</span>
                    )}
                    <span className="num block font-mono text-xs text-muted-foreground">{r.key}</span>
                  </td>
                  <td lang="en" className={TD}>{ITEM_LABEL[r.item as CheckItem] ?? r.item}</td>
                  <td className={TD}><ReviewBadge status={(r.reviewStatus as ReviewStatus | null) ?? ''} /></td>
                  <td className={`${TD} wrap-anywhere`}>{r.note || '–'}</td>
                  <td className={`num ${TD} text-xs whitespace-nowrap`}>{formatTimestamp(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      ) : (
        <EmptyState title="Chưa ai báo quy tắc sai." description="Đánh dấu ở cột “Quy tắc sai” trong trang chi tiết sản phẩm." />
      )}
    </Panel>
  );
}
