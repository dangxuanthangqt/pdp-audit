'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { TryStatus } from './use-try-it';

interface Props {
  status: TryStatus;
  onRun: () => void;
  /** What the button promises, e.g. "Try this occasion". */
  label: string;
  /** The result; shown for `done` and `stale` (marked as old), and while the next one runs. */
  children?: ReactNode;
}

/**
 * The button of "try it" and the place of its answer. The words "only tried, nothing saved" sit next to every answer, so a
 * result is never read as a change that was made. A changed form turns the answer into "typed since: try again".
 */
export function TryBlock({ status, onRun, label, children }: Props) {
  const t = useTranslations('rulesTry');
  const busy = status === 'running';
  const shown = status === 'done' || status === 'stale' || busy;
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-card border border-border p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="secondary" size="sm" loading={busy} onClick={onRun}>{status === 'idle' ? label : t('again')}</Button>
        <span className="text-xs text-muted-foreground">{t('notSaved')}</span>
      </div>
      <div role="status" aria-live="polite" className="flex flex-col gap-2 text-sm">
        {status === 'offline' ? <p className="text-foreground">{t('offline')}</p> : null}
        {status === 'stale' ? <p className="font-medium text-foreground">{t('stale')}</p> : null}
        {shown && children ? <div className={status === 'stale' || busy ? 'flex flex-col gap-2 opacity-70' : 'flex flex-col gap-2'}>{children}</div> : null}
      </div>
    </div>
  );
}
