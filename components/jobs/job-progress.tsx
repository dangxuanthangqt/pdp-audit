'use client';

import { AlertTriangle, CheckCircle2, Clock, Loader2, X, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/ui/cn';
import { fetchJobSnapshot, isTerminal, type JobFetcher, type JobSnapshot, type JobStatus } from '@/lib/ui/job-snapshot';
import { JobResultBlock } from './job-result-block';

interface JobProgressProps {
  jobId: number | string;
  /** Called once when the job reaches `done` or `failed` (e.g. router.refresh()). */
  onFinish?: (job: JobSnapshot) => void;
  pollMs?: number;
  /** Override for tests or a different endpoint. */
  fetchJob?: JobFetcher;
  /** Given: a finished job keeps its panel (result included) until the user presses "Đóng", which calls this. */
  onDismiss?: () => void;
}

const STATUS_VIEW: Record<JobStatus, { label: string; icon: typeof Clock; tone: string }> = {
  queued: { label: 'Đang chờ worker nhận job', icon: Clock, tone: 'text-status-pending bg-status-pending-bg' },
  // Neutral: running, nobody has to act yet (M7). Amber means a person must look; green is kept for "done".
  running: { label: 'Đang chạy', icon: Loader2, tone: 'text-status-pending bg-status-pending-bg' },
  done: { label: 'Hoàn tất', icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  failed: { label: 'Thất bại', icon: XCircle, tone: 'text-status-fail bg-status-fail-bg' },
};

/**
 * Polls the job every 2 s and stops by itself on done/failed or unmount. Network errors keep polling and say so. A done
 * job shows its result (message, report lines); with `onDismiss` the finished panel has a close button.
 */
export function JobProgress({ jobId, onFinish, pollMs = 2000, fetchJob = fetchJobSnapshot, onDismiss }: JobProgressProps) {
  const { toast } = useToast();
  const [job, setJob] = useState<JobSnapshot | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  // Latest callbacks without restarting the polling loop when the parent re-renders.
  const latest = useRef({ onFinish, toast });
  useEffect(() => {
    latest.current = { onFinish, toast };
  });

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      try {
        const snapshot = await fetchJob(jobId, controller.signal);
        if (controller.signal.aborted) return;
        setJob(snapshot);
        setPollError(null);
        if (isTerminal(snapshot.status)) {
          const failed = snapshot.status === 'failed';
          latest.current.toast({
            title: failed ? 'Job thất bại' : 'Job hoàn tất',
            description: failed ? (snapshot.error ?? undefined) : undefined,
            variant: failed ? 'error' : 'success',
          });
          latest.current.onFinish?.(snapshot);
          return;
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setPollError(error instanceof Error ? error.message : 'Không đọc được trạng thái job');
      }
      timer = setTimeout(() => void tick(), pollMs);
    }

    void tick();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [jobId, pollMs, fetchJob]);

  if (!job) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-foreground-muted">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {pollError ? `Chưa đọc được trạng thái job #${jobId}: ${pollError}` : `Đang đọc trạng thái job #${jobId}…`}
      </p>
    );
  }

  const view = STATUS_VIEW[job.status];
  const Icon = view.icon;
  const total = job.progress_total;
  const current = job.progress_current;
  const determinate = total !== null && total > 0;
  const percent = determinate ? Math.min(100, Math.round((current / total) * 100)) : null;
  const text = `${view.label}${determinate ? ` · ${current}/${total}` : ''}`;

  return (
    <div className="flex flex-col gap-2 text-sm">
      <p role="status" aria-atomic="true" className={cn('inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ring-1 ring-foreground/5 ring-inset', view.tone)}>
        <Icon aria-hidden="true" className={cn('size-4', job.status === 'running' && 'animate-spin motion-reduce:animate-none')} />
        {text}
      </p>
      {!isTerminal(job.status) ? (
        <div
          role="progressbar"
          aria-label={`Tiến độ job #${job.id}`}
          aria-valuemin={0}
          aria-valuemax={determinate ? total : undefined}
          aria-valuenow={determinate ? current : undefined}
          aria-valuetext={text}
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn('h-full rounded-full bg-primary transition-[width] duration-[var(--motion-base)]', percent === null && 'w-1/3 animate-pulse motion-reduce:animate-none')}
            style={percent === null ? undefined : { width: `${percent}%` }}
          />
        </div>
      ) : null}
      {job.progress_message ? <p className="wrap-anywhere text-muted-foreground">{job.progress_message}</p> : null}
      {job.status === 'failed' && job.error ? <p className="wrap-anywhere text-status-fail">{job.error}</p> : null}
      {job.status === 'done' ? <JobResultBlock result={job.result} /> : null}
      {isTerminal(job.status) && onDismiss ? (
        <Button variant="ghost" size="sm" className="w-fit" onClick={onDismiss} aria-label={`Đóng kết quả job #${job.id}`}>
          <X aria-hidden="true" />
          Đóng
        </Button>
      ) : null}
      {pollError ? (
        <p className="flex items-center gap-2 text-status-manual">
          <AlertTriangle aria-hidden="true" className="size-4" />
          Mất kết nối khi đọc tiến độ, đang thử lại: {pollError}
        </p>
      ) : null}
    </div>
  );
}
