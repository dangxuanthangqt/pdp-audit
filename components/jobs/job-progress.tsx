'use client';

import { AlertTriangle, Ban, CheckCircle2, Clock, Loader2, X, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { CopyTextButton } from '@/components/shell/copy-text-button';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { formatInteger } from '@/i18n/format-integer';
import { isCancelledJob } from '@/lib/jobs/cancellable';
import { cn } from '@/lib/ui/cn';
import { fetchJobSnapshot, isTerminal, type JobFetcher, type JobSnapshot, type JobStatus } from '@/lib/ui/job-snapshot';
import { JobDetailLine } from './job-detail-line';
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

// Label: `common.job.status.<status>`. A cancelled job is `failed` with error 'cancelled' (isCancelledJob): neutral, not red.
const CANCELLED_VIEW = { icon: Ban, tone: 'text-muted-foreground bg-muted' };
const STATUS_VIEW: Record<JobStatus, { icon: typeof Clock; tone: string }> = {
  queued: { icon: Clock, tone: 'text-status-pending bg-status-pending-bg' },
  // Neutral: running, nobody has to act yet (M7). Amber means a person must look; green is kept for "done".
  running: { icon: Loader2, tone: 'text-status-pending bg-status-pending-bg' },
  done: { icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  failed: { icon: XCircle, tone: 'text-status-fail bg-status-fail-bg' },
};

/**
 * Polls the job every 2 s and stops by itself on done/failed or unmount. Network errors keep polling and say so. A done
 * job shows its result (message, report lines); with `onDismiss` the finished panel has a close button.
 */
export function JobProgress({ jobId, onFinish, pollMs = 2000, fetchJob = fetchJobSnapshot, onDismiss }: JobProgressProps) {
  const t = useTranslations('common.job');
  const tAction = useTranslations('common.actions');
  const errorText = useErrorText();
  const { toast } = useToast();
  const [job, setJob] = useState<JobSnapshot | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  // Latest callbacks without restarting the polling loop when the parent re-renders.
  const latest = useRef({ onFinish, toast, t, errorText });
  useEffect(() => {
    latest.current = { onFinish, toast, t, errorText };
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
          const cancelled = isCancelledJob(snapshot);
          latest.current.toast({
            title: cancelled ? latest.current.t('toastCancelled') : failed ? latest.current.t('toastFailed') : latest.current.t('toastDone'),
            description: failed && !cancelled ? (snapshot.error ?? undefined) : undefined,
            variant: cancelled ? 'info' : failed ? 'error' : 'success',
          });
          latest.current.onFinish?.(snapshot);
          return;
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setPollError(latest.current.errorText(error) ?? latest.current.t('unreadable'));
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
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {pollError ? t('readFailed', { id: String(jobId), error: pollError }) : t('reading', { id: String(jobId) })}
      </p>
    );
  }

  const cancelled = isCancelledJob(job);
  const view = cancelled ? CANCELLED_VIEW : STATUS_VIEW[job.status];
  const Icon = view.icon;
  const total = job.progress_total;
  const current = job.progress_current;
  const determinate = total !== null && total > 0;
  const percent = determinate ? Math.min(100, Math.round((current / total) * 100)) : null;
  const label = cancelled ? t('status.cancelled') : t(`status.${job.status}`);
  const text = determinate ? t('progressText', { status: label, current: formatInteger(current), total: formatInteger(total) }) : label;

  // A finished job the user can close is a card of its own: status and close button on one row, the result below.
  const dismissible = isTerminal(job.status) && onDismiss !== undefined;
  return (
    <div className={cn('flex flex-col gap-2 text-sm', dismissible && 'max-w-md rounded-card bg-surface p-3 shadow-card ring-1 ring-foreground/5')}>
      <div className="flex items-center justify-between gap-2">
        <p role="status" aria-atomic="true" className={cn('inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ring-1 ring-foreground/5 ring-inset', view.tone)}>
          <Icon aria-hidden="true" className={cn('size-4', job.status === 'running' && 'animate-spin motion-reduce:animate-none')} />
          {text}
        </p>
        {dismissible ? (
          <Button variant="ghost" size="icon" className="-my-1.5 -mr-1.5 md:size-8" onClick={onDismiss} aria-label={t('dismissLabel', { id: String(job.id) })} title={tAction('close')}>
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      {!isTerminal(job.status) ? (
        <div
          role="progressbar"
          aria-label={t('progressLabel', { id: String(job.id) })}
          aria-valuemin={0}
          aria-valuemax={determinate ? total : undefined}
          aria-valuenow={determinate ? current : undefined}
          aria-valuetext={text}
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
        >
          {/* A queued job has not started: empty track, no fill. The pulsing third is only for a running job without a total. */}
          {job.status === 'queued' && percent === null ? null : (
            <div
              className={cn('h-full rounded-full bg-primary transition-[width] duration-[var(--motion-base)]', percent === null && 'w-1/3 animate-pulse motion-reduce:animate-none')}
              style={percent === null ? undefined : { width: `${percent}%` }}
            />
          )}
        </div>
      ) : null}
      {/* Two lines high like JobDetailLine, which replaces it when the job starts: the panel keeps its height. The full text is the tooltip. */}
      {job.status === 'queued' ? <p title={t('queuedHint')} className="line-clamp-2 min-h-10 text-sm/5 text-muted-foreground">{t('queuedHint')}</p> : null}
      {job.status === 'running' ? <JobDetailLine message={job.progress_message} /> : null}
      {job.status === 'failed' && job.error && !cancelled ? (
        <div className="flex flex-col gap-2">
          <p className="wrap-anywhere text-status-fail">{job.error}</p>
          <p className="text-sm text-pretty text-muted-foreground">{t('failedHint')}</p>
          <CopyTextButton text={job.error} />
        </div>
      ) : null}
      {job.status === 'done' ? <JobResultBlock result={job.result} /> : null}
      {pollError ? (
        <p className="flex items-center gap-2 text-status-manual">
          <AlertTriangle aria-hidden="true" className="size-4" />
          {t('retrying', { error: pollError })}
        </p>
      ) : null}
    </div>
  );
}
