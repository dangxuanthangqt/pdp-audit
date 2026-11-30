'use client';

import type { LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { JobProgress } from '@/components/jobs/job-progress';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { createJob, type JobType } from './api-client';

interface JobLauncherProps {
  type: JobType;
  payload?: Record<string, unknown>;
  label: string;
  icon?: LucideIcon;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  /** Set when the page should not offer the job (e.g. a rules file is invalid). */
  disabledReason?: string;
}

/**
 * One button that queues a job, shows the progress under it and refreshes the page when the job ends.
 * A duplicate (409) attaches to the job already running instead of failing. The button stays disabled while a job it
 * started is unfinished, so a double click cannot queue the same work twice.
 */
export function JobLauncher({ type, payload, label, icon: Icon, variant, size, disabledReason }: JobLauncherProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [requesting, setRequesting] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);

  async function start() {
    setRequesting(true);
    try {
      const ticket = await createJob(type, payload);
      setJobId(ticket.id);
      toast({
        title: ticket.existing ? `Đang có job #${ticket.id} cùng loại, theo dõi job đó` : `Đã xếp job #${ticket.id}: ${label}`,
        variant: 'info',
      });
    } catch (error) {
      toast({ title: `Không tạo được job: ${label}`, description: error instanceof Error ? error.message : undefined, variant: 'error' });
    } finally {
      setRequesting(false);
    }
  }

  const running = jobId !== null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Button variant={variant} size={size} loading={requesting} disabled={running || disabledReason !== undefined} onClick={() => void start()} title={disabledReason}>
        {Icon && !requesting ? <Icon aria-hidden="true" /> : null}
        {label}
      </Button>
      {disabledReason ? <p className="text-xs text-foreground-muted">{disabledReason}</p> : null}
      {running ? (
        <JobProgress
          jobId={jobId}
          onFinish={() => {
            setJobId(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
