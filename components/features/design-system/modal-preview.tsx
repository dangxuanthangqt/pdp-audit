import { dialogDescriptionClasses, dialogFooterClasses, dialogPanelClasses, dialogTitleClasses } from '@/components/ui/dialog-classes';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import { DemoCard, StateExample } from './design-system-section';

// The approved modal box (components/ui/dialog-classes.ts) drawn open in a static frame, not positioned fixed.
// ConfirmDialog adopts the same classes in phase 03; until then real modals still show their old box. Close button omitted: confirm dialogs close with Huỷ / Esc (overlay.md, I20).

export function ModalPreview() {
  return (
    <DemoCard title="Hộp xác nhận: max-w-md, nút ở góc phải dưới, bấm ra ngoài thì đóng (không có ô nhập)">
      <StateExample label="Đang mở" demoState="open">
        <div className="flex justify-center rounded-xl bg-background px-3 py-8 sm:px-4 sm:py-10">
            <div role="dialog" aria-labelledby="ds-modal-title" aria-describedby="ds-modal-desc" className={cn(dialogPanelClasses, 'relative w-full max-w-md')}>
              <h3 id="ds-modal-title" className={dialogTitleClasses}>
                Hoàn tác Done?
              </h3>
              <p id="ds-modal-desc" className={dialogDescriptionClasses}>
                <span className="font-medium text-foreground">Bộ thiệp Lễ Tạ ơn những chú gà tây vui nhộn, hộp 12 chiếc</span> sẽ được kiểm tra lại ở
                lần quét tiếp theo.
              </p>
              <div className={dialogFooterClasses}>
                <Button variant="secondary">Hủy</Button>
                <Button>Hoàn tác Done</Button>
              </div>
            </div>
        </div>
      </StateExample>
    </DemoCard>
  );
}
