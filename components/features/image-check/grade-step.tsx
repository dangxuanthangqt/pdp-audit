'use client';

import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import type { BatchSummary } from './image-check-api';
import { StepPanel } from './step-panel';

/** Step 2: the one thing the app cannot do for the user. Claude Code grades the images, so the page gives the exact command. */
export function GradeStep({ collection, batch }: { collection: string; batch: BatchSummary | null }) {
  const { toast } = useToast();
  const command = `/check-images ${collection}`;
  const ready = batch?.manifest != null;
  const waiting = batch?.results.length ?? 0;

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      toast({ title: 'Đã sao chép lệnh', description: command, variant: 'success' });
    } catch {
      toast({ title: 'Không sao chép được', description: `Chọn và copy tay: ${command}`, variant: 'error' });
    }
  }

  return (
    <StepPanel step={2} title="Chạy /check-images trong Claude Code" state={!ready ? 'Cần bước 1 trước' : waiting > 0 ? `Đã có ${waiting} file kết quả` : 'Chờ Claude Code chấm'} done={ready && waiting > 0}>
      <ol className="flex max-w-prose list-decimal flex-col gap-1 pl-5 text-sm text-pretty text-foreground">
        <li>Mở Claude Code trong thư mục của app (thư mục chứa <code>ai-queue/</code>).</li>
        <li>Gõ lệnh dưới đây. Claude Code xem ảnh, chấm và ghi kết quả vào <code>ai-queue/{collection}/results/</code>.</li>
        <li>Khi nó báo xong, quay lại đây bấm Nhập kết quả. Chưa nhập thì app chưa biết gì về kết quả.</li>
      </ol>
      {/* One command field: the command on a mint well, the copy button inside its right edge (copy-command convention). */}
      <div className="flex w-fit max-w-full items-center gap-3 rounded-xl bg-muted py-1 pr-1 pl-4">
        <code className="min-w-0 py-1.5 text-sm wrap-anywhere text-foreground">{command}</code>
        <Button variant="secondary" size="sm" onClick={() => void copy()} aria-label={`Sao chép lệnh ${command}`}>
          <Copy aria-hidden="true" />
          Sao chép
        </Button>
      </div>
      {ready && batch.parts.length > 0 ? <p className="text-sm text-pretty text-muted-foreground">Batch chia {batch.parts.length} part, mỗi part một sub-agent chạy song song.</p> : null}
      {!ready ? <p className="text-sm text-pretty text-muted-foreground">Chưa có batch cho collection này: làm bước 1 trước, nếu không lệnh sẽ không có gì để chấm.</p> : null}
    </StepPanel>
  );
}
