import { AlertTriangle, CheckCircle2, Eye, XCircle } from 'lucide-react';
import { Panel } from '@/components/features/shared/panel';
import { StatTile } from '@/components/features/shared/stat-tile';
import { Button } from '@/components/ui/button';
import { DemoCard, StateExample } from './design-system-section';
import { ListRowTableDemo } from './list-row-table-demo';

// Card = the project's Panel and StatTile (components/features/shared, restyled by tokens only; phase 03 reshapes them).
// List row = DataTable row, live.

export function CardAndListRow() {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <StateExample label="Panel: tiêu đề, gợi ý, nút ở góc phải">
          <Panel title="Ưu tiên mùa sắp tới" hint="12 collection" actions={<Button variant="secondary" size="sm">Xem tất cả</Button>}>
            <p className="text-sm/6 text-pretty text-muted-foreground">
              Các collection của mùa Giáng sinh 2026 còn sản phẩm lỗi giá hoặc thiếu tham chiếu Odoo.
            </p>
          </Panel>
        </StateExample>
        <StateExample label="StatTile: số liệu, trung tính và có tông trạng thái">
          <div className="flex flex-wrap gap-3">
            <StatTile label="Sản phẩm đã quét" value={1284} icon={CheckCircle2} />
            <StatTile label="Lỗi" value={37} icon={XCircle} tone="text-status-fail bg-status-fail-bg" />
            <StatTile label="Kiểm thủ công" value={0} icon={Eye} tone="text-status-manual bg-status-manual-bg" />
          </div>
        </StateExample>
      </div>
      <DemoCard title="Dòng danh sách (dòng bảng): thường, đã chọn, tên dài, rê chuột để xem nền rê">
        <ListRowTableDemo />
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <AlertTriangle aria-hidden="true" className="size-3.5" />
          Bảng thật dựng lại theo khuôn dòng của skill ở phase 03; ở đây chỉ đổi token.
        </p>
      </DemoCard>
    </div>
  );
}
