'use client';

import { DatabaseBackup } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { createBackup, type BackupResult } from '@/components/features/shared/api-client';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

/** Copy of the database into data/backups (VACUUM INTO, checked, the newest ones kept). Safe while the worker runs. */
export function BackupButton() {
  const t = useTranslations('settings.backup');
  const errorText = useErrorText();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const [last, setLast] = useState<BackupResult | null>(null);

  async function backup() {
    setPending(true);
    try {
      const result = await createBackup();
      setLast(result);
      toast({ title: t('done', { file: result.file }), variant: 'success' });
    } catch (error) {
      toast({ title: t('failed'), description: errorText(error), variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" loading={pending} onClick={() => void backup()}>
        {pending ? null : <DatabaseBackup aria-hidden="true" />}
        {t('button')}
      </Button>
      {last ? (
        <p role="status" className="text-sm text-foreground-body">
          {t.rich(last.integrity ? 'createdChecked' : 'created', {
            file: last.file,
            size: (last.bytes / 1024 / 1024).toFixed(1),
            integrity: last.integrity ?? '',
            num: (chunks: ReactNode) => <span className="num">{chunks}</span>,
          })}
        </p>
      ) : null}
    </div>
  );
}
