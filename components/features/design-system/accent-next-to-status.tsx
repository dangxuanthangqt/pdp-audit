import { CheckCircle2, Download } from 'lucide-react';
import { ReviewBadge } from '@/components/status/review-badge';
import { StatusBadge } from '@/components/status/status-badge';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { Button } from '@/components/ui/button';
import { DemoCard, StateExample } from './design-system-section';

// The accent check the user asked for: the green primary button (142°) sits right next to the real PASS / FAIL / MANUAL
// badges (PASS is emerald, ~162°). Green only fills primary buttons; badges keep the fixed status tones (M7).

export function AccentNextToStatus() {
  return (
    <DemoCard title="Nút chính đặt cạnh badge trạng thái thật">
      <div className="flex flex-col gap-5">
        <StateExample label="Đầu trang sản phẩm: nút chính cạnh badge cỡ md">
          <div className="grid justify-start gap-3 lg:grid-cols-[auto_auto] lg:items-center">
            <div className="flex items-center gap-2">
              <StatusBadge status="PASS" />
              <StatusBadge status="FAIL" />
              <StatusBadge status="MANUAL" />
            </div>
            <div className="flex items-center gap-2">
            <Button>
              <CheckCircle2 aria-hidden="true" />
              Đánh dấu Done
            </Button>
            <Button variant="secondary">
              <Download aria-hidden="true" />
              Tải Excel
            </Button>
            </div>
          </div>
        </StateExample>
        <StateExample label="Dòng bảng: badge cỡ sm, review, tiến độ, nút sm">
          <div className="grid justify-start gap-3 rounded-xl border border-border-strong px-3 py-2.5 xl:grid-cols-[auto_auto_auto] xl:items-center">
            <div className="flex items-center gap-2">
              <code className="text-xs text-foreground">LP-10293-XMAS-25</code>
              <ReviewBadge status="OK" />
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status="PASS" size="sm" />
              <StatusBadge status="FAIL" size="sm" />
              <StatusBadge status="MANUAL" size="sm" />
            </div>
            <div className="flex items-center gap-3">
              <ProgressBar done={12} total={40} label="Tiến độ Done của Holiday Card Packs" />
              <Button size="sm">Đánh dấu Done</Button>
            </div>
          </div>
        </StateExample>
      </div>
    </DemoCard>
  );
}
