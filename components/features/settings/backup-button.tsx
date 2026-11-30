'use client';

import { DatabaseBackup } from 'lucide-react';
import { useState } from 'react';
import { createBackup, type BackupResult } from '@/components/features/shared/api-client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

/** Copy of the database into data/backups (VACUUM INTO, checked, the newest ones kept). Safe while the worker runs. */
export function BackupButton() {
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const [last, setLast] = useState<BackupResult | null>(null);

  async function backup() {
    setPending(true);
    try {
      const result = await createBackup();
      setLast(result);
      toast({ title: `Đã sao lưu: ${result.file}`, variant: 'success' });
    } catch (error) {
      toast({ title: 'Không sao lưu được', description: error instanceof Error ? error.message : undefined, variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" loading={pending} onClick={() => void backup()}>
        {pending ? null : <DatabaseBackup aria-hidden="true" />}
        Sao lưu database ngay
      </Button>
      {last ? (
        <p role="status" className="text-sm text-foreground-body">
          Đã tạo <span className="num">{last.file}</span> ({(last.bytes / 1024 / 1024).toFixed(1)} MB){last.integrity ? `, kiểm tra toàn vẹn: ${last.integrity}` : ''}.
        </p>
      ) : null}
    </div>
  );
}
