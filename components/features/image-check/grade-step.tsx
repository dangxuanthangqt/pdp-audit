'use client';

import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { formatInteger } from '@/i18n/format-integer';
import type { BatchSummary } from './image-check-api';
import { StepPanel } from './step-panel';

/** Step 2: the one thing the app cannot do for the user. Claude Code grades the images, so the page gives the exact command. */
export function GradeStep({ collection, batch }: { collection: string; batch: BatchSummary | null }) {
  const t = useTranslations('imageCheck.grade');
  const { toast } = useToast();
  const command = `/check-images ${collection}`;
  const ready = batch?.manifest != null;
  const waiting = batch?.results.length ?? 0;

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      toast({ title: t('copied'), description: command, variant: 'success' });
    } catch {
      toast({ title: t('copyFailed'), description: t('copyByHand', { command }), variant: 'error' });
    }
  }

  const code = (chunks: ReactNode) => <code>{chunks}</code>;
  const state = !ready ? t('stateNeedsPrepare') : waiting > 0 ? t('stateResults', { n: waiting, shown: formatInteger(waiting) }) : t('stateWaiting');
  return (
    <StepPanel step={2} title={t('title')} state={state} done={ready && waiting > 0}>
      <ol className="flex max-w-prose list-decimal flex-col gap-1 pl-5 text-sm text-pretty text-foreground">
        <li>{t.rich('openClaude', { code })}</li>
        <li>{t.rich('typeCommand', { collection, code })}</li>
        <li>{t('comeBack')}</li>
      </ol>
      {/* One command field: the command on a mint well, the copy button inside its right edge (copy-command convention). */}
      <div className="flex w-fit max-w-full items-center gap-3 rounded-xl bg-muted py-1 pr-1 pl-4">
        <code className="min-w-0 py-1.5 text-sm wrap-anywhere text-foreground">{command}</code>
        <Button variant="secondary" size="sm" onClick={() => void copy()} aria-label={t('copyLabel', { command })}>
          <Copy aria-hidden="true" />
          {t('copy')}
        </Button>
      </div>
      {ready && batch.parts.length > 0 ? <p className="text-sm text-pretty text-muted-foreground">{t('parts', { n: batch.parts.length, shown: formatInteger(batch.parts.length) })}</p> : null}
      {!ready ? <p className="text-sm text-pretty text-muted-foreground">{t('noBatch')}</p> : null}
    </StepPanel>
  );
}
