'use client';

import { CalendarSync, Database, RefreshCw, ShieldCheck, WifiOff, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFollowedJob } from '@/components/jobs/use-followed-job';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { createJob, type JobType } from './api-client';
import { RULES_INVALID_REASON } from './rules-invalid-reason';
import { useErrorText } from './use-error-text';

/**
 * Icons are chosen by name: a Server Component page cannot pass a component (a function) to this Client Component,
 * only plain values cross the server/client boundary.
 */
const ICONS = { refresh: RefreshCw, offline: WifiOff, catalog: Database, calendar: CalendarSync, access: ShieldCheck } satisfies Record<string, LucideIcon>;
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
}

/**
 * One button that queues a job, shows the progress under it and refreshes the page when the job ends; the finished
 * panel (with the job's result) stays until the user closes it or starts the job again.
 * A duplicate (409) attaches to the job already running instead of failing. The button stays disabled while a job it
 * started is unfinished, so a double click cannot queue the same work twice.
 */
export function JobLauncher({ type, payload, label, icon, variant, size, hint, disabledReason }: JobLauncherProps) {
  const Icon = icon ? ICONS[icon] : undefined;
  const t = useTranslations('common.job');
  const tRules = useTranslations('errors.rules');
  const errorText = useErrorText();
  const { toast } = useToast();
  // The rules-invalid reason arrives in the default locale (a page passes a plain string): show it in the UI language.
  const reason = disabledReason === RULES_INVALID_REASON ? tRules('invalidReason') : disabledReason;
  const [requesting, setRequesting] = useState(false);
  const { running, follow, panel } = useFollowedJob();

  async function start() {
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

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Button variant={variant} size={size} loading={requesting} disabled={running || reason !== undefined} onClick={() => void start()} title={reason}>
        {Icon && !requesting ? <Icon aria-hidden="true" /> : null}
        {label}
      </Button>
      {hint ? <p className="max-w-prose text-xs text-pretty text-muted-foreground">{hint}</p> : null}
      {reason ? <p className="text-xs text-muted-foreground">{reason}</p> : null}
      {panel}
    </div>
  );
}
