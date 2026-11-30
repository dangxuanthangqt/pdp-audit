'use client';

import { ScanSearch } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { JobProgress } from '@/components/jobs/job-progress';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { createJob } from '@/components/features/shared/api-client';
import { isHandle } from './handle';

/** Scan one collection by handle (or the live URL), online or offline. The typed handle stays in the box when the API fails. */
export function ScanJobForm({ disabledReason }: { disabledReason?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [ref, setRef] = useState('');
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const handle = handleFrom(ref);
    if (!handle) {
      setError('Nhập handle collection (ví dụ holiday-card-packs) hoặc URL collection trên lovepop.com.');
      return;
    }
    setError(null);
    setPending(true);
    try {
      const ticket = await createJob('scan', { handle, offline });
      setJobId(ticket.id);
      toast({ title: ticket.existing ? `Đang có job #${ticket.id} cùng loại, theo dõi job đó` : `Đã xếp job quét #${ticket.id}: ${handle}`, variant: 'info' });
    } catch (e) {
      toast({ title: 'Không tạo được job quét', description: e instanceof Error ? e.message : undefined, variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-2" noValidate>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-64 flex-1 flex-col gap-1 sm:max-w-md">
          <label htmlFor="scan-ref" className="text-xs font-semibold text-foreground">Quét collection (handle hoặc URL)</label>
          <Input id="scan-ref" value={ref} onChange={(e) => setRef(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'scan-ref-error' : undefined} autoComplete="off" placeholder="holiday-card-packs" />
        </div>
        <div className="flex min-h-11 items-center gap-2">
          <input id="scan-offline" type="checkbox" checked={offline} onChange={(e) => setOffline(e.target.checked)} className="size-[18px] accent-primary" />
          <label htmlFor="scan-offline" className="text-sm font-semibold text-foreground">Offline (dùng cache)</label>
        </div>
        <Button type="submit" variant="secondary" loading={pending} disabled={jobId !== null || disabledReason !== undefined} title={disabledReason}>
          {pending ? null : <ScanSearch aria-hidden="true" />}
          Quét
        </Button>
      </div>
      {error ? <p id="scan-ref-error" role="alert" className="text-sm font-semibold text-status-fail">{error}</p> : null}
      {disabledReason ? <p className="text-xs text-foreground-muted">{disabledReason}</p> : null}
      {jobId !== null ? <JobProgress jobId={jobId} onFinish={() => { setJobId(null); router.refresh(); }} /> : null}
    </form>
  );
}

/** Handle from what was typed: a bare handle, or the `/collections/<handle>` part of a URL. */
function handleFrom(raw: string): string | null {
  const text = raw.trim();
  const fromUrl = /\/collections\/([^/?#]+)/.exec(text)?.[1];
  const candidate = fromUrl ?? text;
  return isHandle(candidate) ? candidate : null;
}
