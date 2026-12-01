'use client';

import { CheckCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { doneAllPass } from '@/components/features/shared/api-client';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';

interface CollectionActionsProps {
  handle: string;
  scanned: boolean;
  exportHref: string;
  jobDisabledReason?: string;
}

/**
 * Header actions: rescan (online / offline with the cache) and the Excel export. Under `sm` each button takes the full
 * width (no lone wrapped button; PageHeader gives its action slot the full width under sm); from `sm` they sit on one row. "Done mọi sản phẩm PASS" lives in the listing tool row.
 */
export function CollectionActions({ handle, scanned, exportHref, jobDisabledReason }: CollectionActionsProps) {
  return (
    <div className="grid w-full grid-cols-1 items-start gap-2 sm:flex sm:w-auto sm:flex-nowrap">
      <JobLauncher type="scan" payload={{ handle, offline: false }} label={scanned ? 'Quét lại collection' : 'Quét collection'} icon="refresh" disabledReason={jobDisabledReason} />
      <JobLauncher type="scan" payload={{ handle, offline: true }} label="Quét offline (dùng cache)" icon="offline" variant="secondary" disabledReason={jobDisabledReason} />
      <ExcelDownloadLink href={exportHref} label="Xuất Excel" />
    </div>
  );
}

interface DoneAllPassActionProps {
  handle: string;
  /** Products with no FAIL/MANUAL/NO_REFERENCE and no "Cần sửa" review: what "Done mọi sản phẩm PASS" will mark. */
  allPassCount: number;
}

/** "Done all PASS" with its confirmation and toast; shown in the tool row right above the product table. */
export function DoneAllPassAction({ handle, allPassCount }: DoneAllPassActionProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  if (allPassCount <= 0) return null;
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setConfirmOpen(true)}>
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
  );
}
