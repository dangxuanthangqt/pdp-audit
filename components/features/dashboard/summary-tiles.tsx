import { CheckCircle2, Clock, Eye, HelpCircle, PackageSearch, Wrench, XCircle } from 'lucide-react';
import { StatTile } from '@/components/features/shared/stat-tile';
import { STATUS_META } from '@/lib/ui/status-meta';
import { REVIEW_META } from '@/lib/ui/review-meta';
import type { Dashboard } from '@/lib/views/types';

export function SummaryTiles({ tiles }: { tiles: Dashboard['tiles'] }) {
  return (
    <section aria-label="Số liệu tổng" className="flex flex-wrap gap-3">
      <StatTile label="Sản phẩm đã kiểm tra" value={tiles.audited} icon={PackageSearch} />
      <StatTile label="Có dòng Lỗi" value={tiles.fail} icon={XCircle} tone={STATUS_META.FAIL.tone} />
      <StatTile label="Có dòng Kiểm thủ công" value={tiles.manual} icon={Eye} tone={STATUS_META.MANUAL.tone} />
      <StatTile label="Có dòng Thiếu tham chiếu" value={tiles.no_reference} icon={HelpCircle} tone={STATUS_META.NO_REFERENCE.tone} />
      <StatTile label="Kiểm tra ảnh đang chờ" value={tiles.pending_images} icon={Clock} tone={STATUS_META.PENDING.tone} />
      <StatTile label={`Dòng đã đánh dấu “${REVIEW_META.NEEDS_FIX.label}”`} value={tiles.needs_fix} icon={Wrench} tone={REVIEW_META.NEEDS_FIX.tone} />
      <StatTile label="Sản phẩm đã Done" value={tiles.done} icon={CheckCircle2} tone={STATUS_META.PASS.tone} />
    </section>
  );
}
