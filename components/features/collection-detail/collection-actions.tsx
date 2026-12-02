'use client';

import { CheckCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { doneAllPass } from '@/components/features/shared/api-client';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';
import { formatInteger } from '@/i18n/format-integer';

interface CollectionActionsProps {
  handle: string;
  scanned: boolean;
  exportHref: string;
  jobDisabledReason?: string;
  /** The scan or check already running for this collection (found on the server): the first scan button follows it. */
  attachJobId?: number;
}

/**
 * Header actions: rescan (online / offline with the cache) and the Excel export. Under `sm` each button takes the full
 * width (no lone wrapped button; PageHeader gives its action slot the full width under sm); from `sm` they sit on one row. "Done mọi sản phẩm PASS" lives in the listing tool row.
 */
export function CollectionActions({ handle, scanned, exportHref, jobDisabledReason, attachJobId }: CollectionActionsProps) {
  const t = useTranslations('collectionDetail.actions');
  return (
    <div className="grid w-full grid-cols-1 items-start gap-2 sm:flex sm:w-auto sm:flex-nowrap">
      <JobLauncher type="scan" payload={{ handle, offline: false }} label={scanned ? t('rescan') : t('scan')} icon="refresh" disabledReason={jobDisabledReason} attachJobId={attachJobId} />
      <JobLauncher type="scan" payload={{ handle, offline: true }} label={t('scanOffline')} icon="offline" variant="secondary" disabledReason={jobDisabledReason} />
      <ExcelDownloadLink href={exportHref} label={t('export')} />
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
  const t = useTranslations('collectionDetail.actions');
  const router = useRouter();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  if (allPassCount <= 0) return null;
  const count = (n: number) => ({ n, shown: formatInteger(n) });
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setConfirmOpen(true)}>
        <CheckCheck aria-hidden="true" />
        {t('doneAllPass', { shown: formatInteger(allPassCount) })}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('doneAllPassTitle', count(allPassCount))}
        description={t('doneAllPassDescription')}
        confirmLabel={t('doneAllPassConfirm')}
        onConfirm={async () => {
          const done = await doneAllPass(handle);
          toast({ title: t('doneAllPassDone', count(done)), variant: 'success' });
          router.refresh();
        }}
      />
    </>
  );
}
