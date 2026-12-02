'use client';

import { ScanSearch } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { useFollowedJob } from '@/components/jobs/use-followed-job';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { createJob } from '@/components/features/shared/api-client';
import { RULES_INVALID_REASON } from '@/components/features/shared/rules-invalid-reason';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { isHandle } from './handle';

/** One label style for the fields and the checkbox (as the image-check form): text-sm medium, only as wide as its text. */
const FIELD_LABEL = 'w-fit cursor-pointer text-sm font-medium text-foreground';

/** Scan one collection by handle (or the live URL), online or offline. The typed handle stays in the box when the API fails. */
export function ScanJobForm({ disabledReason }: { disabledReason?: string }) {
  const t = useTranslations('sources.scan');
  const tJob = useTranslations('common.job');
  const tRules = useTranslations('errors.rules');
  const errorText = useErrorText();
  const { toast } = useToast();
  // The rules-invalid reason arrives in the default locale (a page passes a plain string): show it in the UI language.
  const reason = disabledReason === RULES_INVALID_REASON ? tRules('invalidReason') : disabledReason;
  const [ref, setRef] = useState('');
  const [offline, setOffline] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [pending, setPending] = useState(false);
  const { running, follow, panel } = useFollowedJob();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const handle = handleFrom(ref);
    if (!handle) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setPending(true);
    try {
      const ticket = await createJob('scan', { handle, offline });
      follow(ticket.id);
      const id = String(ticket.id);
      toast({ title: ticket.existing ? tJob('attached', { id }) : t('queued', { id, handle }), variant: 'info' });
    } catch (e) {
      toast({ title: t('createFailed'), description: errorText(e), variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-2" noValidate>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:min-w-64 sm:flex-1 sm:max-w-md">
          <label htmlFor="scan-ref" className={FIELD_LABEL}>{t('label')}</label>
          <Input id="scan-ref" value={ref} onChange={(e) => setRef(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={invalid ? 'scan-ref-error' : undefined} autoComplete="off" placeholder="holiday-card-packs" />
          {/* Under its own field; --error-strong (status-fail) reads 6:1 on the white panel and on the mint page (W6). */}
          {invalid ? <p id="scan-ref-error" role="alert" className="text-sm font-medium text-pretty text-status-fail">{t('invalidHandle')}</p> : null}
        </div>
        {/* The controls sit level with the input (label height + gap above them from sm). */}
        <div className="flex items-center gap-3 sm:mt-[1.625rem]">
          <div className="-ml-3 flex items-center md:h-10">
            <Checkbox id="scan-offline" aria-label={t('offline')} checked={offline} onChange={(e) => setOffline(e.target.checked)} />
            <label htmlFor="scan-offline" className={FIELD_LABEL}>{t('offline')}</label>
          </div>
          <Button type="submit" variant="secondary" loading={pending} disabled={running || reason !== undefined} title={reason}>
            {pending ? null : <ScanSearch aria-hidden="true" />}
            {t('submit')}
          </Button>
        </div>
      </div>
      {reason ? <p className="text-xs text-muted-foreground">{reason}</p> : null}
      {panel}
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
