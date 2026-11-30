'use client';

import { CheckCheck, Download, RefreshCw, WifiOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { doneAllPass } from '@/components/features/shared/api-client';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { Button, buttonVariants } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/ui/cn';

interface CollectionActionsProps {
  handle: string;
  scanned: boolean;
  /** Products with no FAIL/MANUAL/NO_REFERENCE and no "Cần sửa" review: what "Done mọi sản phẩm PASS" will mark. */
  allPassCount: number;
  exportHref: string;
  jobDisabledReason?: string;
}

/** Rescan (online / offline with the cache), Excel export and "Done all PASS", each with pending state and a toast. */
export function CollectionActions({ handle, scanned, allPassCount, exportHref, jobDisabledReason }: CollectionActionsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-start gap-2">
      <JobLauncher type="scan" payload={{ handle, offline: false }} label={scanned ? 'Quét lại collection' : 'Quét collection'} icon={RefreshCw} disabledReason={jobDisabledReason} />
      <JobLauncher type="scan" payload={{ handle, offline: true }} label="Quét offline (dùng cache)" icon={WifiOff} variant="secondary" disabledReason={jobDisabledReason} />
      <a href={exportHref} download className={cn(buttonVariants({ variant: 'secondary' }))}>
        <Download aria-hidden="true" />
        Xuất Excel
      </a>
      {allPassCount > 0 ? (
        <>
          <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
            <CheckCheck aria-hidden="true" />
            Done mọi sản phẩm PASS ({allPassCount})
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={`Đánh dấu Done ${allPassCount} sản phẩm?`}
            description="Chỉ các sản phẩm không có lỗi, kiểm thủ công hay thiếu tham chiếu và không có review Cần sửa. Có thể hoàn tác từng sản phẩm."
            confirmLabel="Đánh dấu Done"
            onConfirm={async () => {
              const done = await doneAllPass(handle);
              toast({ title: `Đã đánh dấu Done ${done} sản phẩm`, variant: 'success' });
              router.refresh();
            }}
          />
        </>
      ) : null}
    </div>
  );
}
