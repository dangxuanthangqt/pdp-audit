import { DataFreshness } from '@/components/status/data-freshness';
import { ResultChangedBadge, ReviewBadge } from '@/components/status/review-badge';
import { StatusBadge } from '@/components/status/status-badge';
import { STATUSES } from '@/lib/checks/model';
import { DemoCard, StateExample } from './design-system-section';

// The project's own badges (components/status/*), untouched here: only the tokens changed. Phase 03 reshapes them to M7
// (pill, ring-inset). Four tones; statuses sharing a tone differ by icon.

const NOW = new Date('2026-12-01T09:00:00');

export function StatusBadgeGallery() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <DemoCard title="Kết quả kiểm tra">
        <StateExample label="Cỡ md">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] justify-items-start gap-2">
            {STATUSES.map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </div>
        </StateExample>
        <StateExample label="Cỡ sm · trong bảng">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] justify-items-start gap-2">
            {STATUSES.map((s) => (
              <StatusBadge key={s} status={s} size="sm" />
            ))}
          </div>
        </StateExample>
        <StateExample label="Giá trị lạ từ dữ liệu ngoài">
          <StatusBadge status="ERROR_UPSTREAM" />
        </StateExample>
      </DemoCard>
      <DemoCard title="Review và độ mới dữ liệu">
        <StateExample label="Review">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] justify-items-start gap-2">
            <ReviewBadge status={null} />
            <ReviewBadge status="OK" />
            <ReviewBadge status="NEEDS_FIX" />
            <ReviewBadge status="FIXED" />
            <ResultChangedBadge />
          </div>
        </StateExample>
        <StateExample label="Độ mới: mới, đã cũ, chưa có">
          <div className="flex flex-col items-start gap-2">
            <DataFreshness label="Catalog" timestamp="2026-12-01T08:30:00" now={NOW} />
            <DataFreshness label="Odoo export" timestamp="2026-11-28T17:05:00" now={NOW} />
            <DataFreshness label="Lưới live" timestamp={null} now={NOW} />
          </div>
        </StateExample>
      </DemoCard>
    </div>
  );
}
