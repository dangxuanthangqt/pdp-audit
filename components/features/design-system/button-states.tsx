import { CheckCircle2, Download, MoreHorizontal, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DemoCard, StateExample } from './design-system-section';

// Every Button variant, one static example per state. Forced states repaint the real component with the class the
// state would apply, inside `inert` (D9). "Thường" examples are live.

type Variant = 'default' | 'secondary' | 'ghost' | 'destructive';

const ROWS: Array<{ variant: Variant; name: string; label: string; icon?: typeof Download; hover: string }> = [
  { variant: 'default', name: 'Chính (default): gradient Vivid, nút duy nhất cần nổi của một khu', label: 'Đánh dấu Done', icon: CheckCircle2, hover: 'brightness-90' },
  { variant: 'secondary', name: 'Viền (secondary): nút mặc định', label: 'Tải Excel', icon: Download, hover: 'bg-button-hover' },
  { variant: 'ghost', name: 'Ghost: hành động phụ trong hàng', label: 'Hoàn tác Done', hover: 'bg-foreground/5 text-foreground' },
  { variant: 'destructive', name: 'Nguy hiểm (destructive): luôn đỏ nhạt, không viền', label: 'Xoá bản sao lưu', icon: Trash2, hover: 'bg-danger-bg-hover' },
];

const FOCUS = 'ring-2 ring-ring ring-offset-2 ring-offset-background';

export function ButtonStates() {
  return (
    <div className="flex flex-col gap-3">
      {ROWS.map(({ variant, name, label, icon: Icon, hover }) => {
        const content = (
          <>
            {Icon ? <Icon aria-hidden="true" /> : null}
            {label}
          </>
        );
        return (
          <DemoCard key={variant} title={name}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-5">
              <StateExample label="Thường">
                <Button variant={variant}>{content}</Button>
              </StateExample>
              <StateExample label="Rê" demoState="hover">
                <Button variant={variant} className={hover}>
                  {content}
                </Button>
              </StateExample>
              <StateExample label="Focus bàn phím" demoState="focus">
                <Button variant={variant} className={FOCUS}>
                  {content}
                </Button>
              </StateExample>
              <StateExample label="Khoá" demoState="disabled">
                <Button variant={variant} disabled>
                  {content}
                </Button>
              </StateExample>
              <StateExample label="Đang xử lý" demoState="loading">
                <Button variant={variant} loading>
                  {label}
                </Button>
              </StateExample>
            </div>
          </DemoCard>
        );
      })}
      <DemoCard title="Cỡ khác">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-5">
          <StateExample label="sm · trong thanh công cụ">
            <Button variant="secondary" size="sm">
              Trang sau
            </Button>
          </StateExample>
          <StateExample label="icon · chỉ có icon">
            <Button variant="ghost" size="icon" aria-label="Thao tác khác">
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </StateExample>
          <StateExample label="icon · viền">
            <Button variant="secondary" size="icon" aria-label="Tải Excel">
              <Download aria-hidden="true" />
            </Button>
          </StateExample>
          <StateExample label="Nhãn dài trong khung hẹp" demoState="wrap">
            <div className="w-36">
              <Button variant="secondary">Quét lại collection Holiday Card Packs</Button>
            </div>
          </StateExample>
        </div>
      </DemoCard>
    </div>
  );
}
