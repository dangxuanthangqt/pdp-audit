'use client';

import { CalendarSync, Database, RefreshCw, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useFollowedJob } from '@/components/jobs/use-followed-job';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { jobsAhead, type ActiveJob } from '@/lib/ui/jobs-ahead';
import { listActiveJobs } from './active-jobs-api';
import { createJob, type JobType } from './api-client';
import { QueueWarningDialog } from './queue-warning-dialog';
import { RULES_INVALID_REASON } from './rules-invalid-reason';
import { useErrorText } from './use-error-text';

/**
 * Icons are chosen by name: a Server Component page cannot pass a component (a function) to this Client Component,
 * only plain values cross the server/client boundary.
 */
const ICONS = { refresh: RefreshCw, catalog: Database, calendar: CalendarSync, access: ShieldCheck } satisfies Record<string, LucideIcon>;
export type JobIconName = keyof typeof ICONS;

interface JobLauncherProps {
  type: JobType;
  payload?: Record<string, unknown>;
  label: string;
  icon?: JobIconName;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  /** One short line under the button saying what pressing it does (not what it is called). */
  hint?: string;
  /** Set when the page should not offer the job (e.g. a rules file is invalid). */
  disabledReason?: string;
  /** A job already unfinished for this page (found by the server): follow it once on mount, as if this button had started it. */
  attachJobId?: number;
}

/**
 * One button that queues a job, shows the progress under it and refreshes the page when the job ends; the finished
 * panel (with the job's result) stays until the user closes it or starts the job again.
 * A duplicate (409) attaches to the job already running instead of failing. The button stays disabled while a job it
 * started is unfinished, so a double click cannot queue the same work twice.
 */
export function JobLauncher({ type, payload, label, icon, variant, size, hint, disabledReason, attachJobId }: JobLauncherProps) {
  const Icon = icon ? ICONS[icon] : undefined;
  const t = useTranslations('common.job');
  const tRules = useTranslations('errors.rules');
  const errorText = useErrorText();
  const { toast } = useToast();
  // The rules-invalid reason arrives in the default locale (a page passes a plain string): show it in the UI language.
  const reason = disabledReason === RULES_INVALID_REASON ? tRules('invalidReason') : disabledReason;
  const [requesting, setRequesting] = useState(false);
  const [warning, setWarning] = useState<{ ahead: ActiveJob[]; nowMs: number } | null>(null);
  const { running, follow, panel } = useFollowedJob();

  // Only the job the page was rendered with: a later change of the prop (a refresh) must not switch the panel to another job.
  const attached = useRef(false);
  useEffect(() => {
    if (attachJobId === undefined || attached.current) return;
    attached.current = true;
    follow(attachJobId);
  }, [attachJobId, follow]);

  /** Ask the server for the job; a duplicate (409) attaches to the job already there. */
  async function submit() {
    setRequesting(true);
    try {
      const ticket = await createJob(type, payload);
      follow(ticket.id);
      toast({
        title: ticket.existing ? t('attached', { id: String(ticket.id) }) : t('queued', { id: String(ticket.id), label }),
        variant: 'info',
      });
    } catch (error) {
      toast({ title: t('createFailed', { label }), description: errorText(error), variant: 'error' });
    } finally {
      setRequesting(false);
    }
  }

  /** Other jobs unfinished: ask first (the server runs one job at a time, so this one would wait). Nothing ahead, or the list unreadable: create it. */
  async function start() {
    setRequesting(true);
    const { jobs, nowMs } = await listActiveJobs();
    const ahead = jobsAhead(jobs, type, payload);
    setRequesting(false);
    if (ahead.length === 0) return submit();
    setWarning({ ahead, nowMs });
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* From `sm` the button keeps its own width: in a flex column it would stretch to the progress panel / hint under it and jump when they appear or go. Under `sm` it fills the column (full-width buttons). */}
      <Button className="sm:self-start" variant={variant} size={size} loading={requesting} disabled={running || reason !== undefined} onClick={() => void start()} title={reason}>
        {Icon && !requesting ? <Icon aria-hidden="true" /> : null}
        {label}
      </Button>
      {hint ? <p className="max-w-prose text-xs text-pretty text-muted-foreground">{hint}</p> : null}
      {reason ? <p className="text-xs text-muted-foreground">{reason}</p> : null}
      {/* While the job runs the panel takes the width of the column (w-0 + min-w-full) and never sets it: the queued hint used to make
          the column as wide as its text, so the page header wrapped its buttons under the title, and back again at the next poll. */}
      {panel ? <div className={running ? 'w-0 min-w-full' : undefined}>{panel}</div> : null}
      {warning ? (
        <QueueWarningDialog
          open
          onOpenChange={(open) => !open && setWarning(null)}
          ahead={warning.ahead}
          label={label}
          nowMs={warning.nowMs}
          onConfirm={() => {
            setWarning(null);
            void submit();
          }}
        />
      ) : null}
    </div>
  );
}
