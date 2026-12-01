import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { DemoCard, StateExample } from './design-system-section';

// Empty states (one quiet line where the data would be, icon only for a page-level error) and the loading skeleton.

export function EmptyAndLoadingStates() {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <DemoCard title="Rỗng do lọc">
        <StateExample label="Bảng không còn dòng nào">
          <EmptyState title="Không có sản phẩm nào khớp bộ lọc" description="Bỏ bớt bộ lọc hoặc bấm Xóa bộ lọc." />
        </StateExample>
      </DemoCard>
      <DemoCard title="Chưa có dữ liệu, có bước tiếp">
        <StateExample label="Có nút">
          <EmptyState
            title="Collection này chưa được quét"
            description="Bấm Quét collection ở trên (khoảng 1 giây mỗi sản phẩm)."
            action={<Button variant="secondary">Quét collection</Button>}
          />
        </StateExample>
      </DemoCard>
      <DemoCard title="Lỗi tải, cả trang">
        <StateExample label="Có icon">
          <EmptyState icon={AlertTriangle} title="Không đọc được dữ liệu" description="ENOENT: không tìm thấy file results.jsonl" />
        </StateExample>
      </DemoCard>
      <DemoCard title="Đang tải: khung chờ đúng hình dòng thật" className="lg:col-span-3">
        <StateExample label="Ba dòng bảng">
          <div aria-busy="true" className="flex flex-col divide-y divide-border">
            <span className="sr-only">Đang tải danh sách sản phẩm</span>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4 py-3">
                <Skeleton className="size-5 rounded-md" />
                <Skeleton className="h-3 w-24 rounded-full" />
                <Skeleton className="h-3 flex-1 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </StateExample>
      </DemoCard>
    </div>
  );
}
