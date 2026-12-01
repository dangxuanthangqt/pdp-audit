'use client';

import { FileInput } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';
import { importImageResults } from '@/components/features/shared/api-client';
import { formatTimestamp } from '@/components/features/shared/format';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { useToast } from '@/components/ui/toast';
import { formatInteger } from '@/i18n/format-integer';
import type { BatchSummary } from './image-check-api';
import { ImportOutcome } from './import-outcome';
import { ImportRefusal } from './import-refusal';
import { StepPanel } from './step-panel';
import { useImageCheckErrorText } from './use-image-check-error-text';
import { useImageJob } from './use-image-job';

interface ImportStepProps {
  collection: string;
  batch: BatchSummary | null;
  /** The import job ended: stored results change the progress and the product rows. */
  onFinished: () => void;
}

const ALL_FILES = '';

/** Step 3: store what Claude Code wrote (job image-import). All results files together, or one file. All or nothing. */
export function ImportStep({ collection, batch, onFinished }: ImportStepProps) {
  const t = useTranslations('imageCheck.import');
  const errorText = useImageCheckErrorText();
  const { toast } = useToast();
  const [file, setFile] = useState(ALL_FILES);
  const [requesting, setRequesting] = useState(false);
  const { running, follow, settled, panel } = useImageJob({ onSettled: onFinished, ownsFailure: true });
  const results = useMemo(() => batch?.results ?? [], [batch]);
  const fileOptions = useMemo(
    () => [{ value: ALL_FILES, label: t('allFiles', { n: results.length, shown: formatInteger(results.length) }) }, ...results.map((r) => ({ value: r.file, label: `${r.file} · ${formatTimestamp(r.modified_at)}` }))],
    [results, t],
  );
  const chosen = results.some((r) => r.file === file) ? file : ALL_FILES;

  async function start() {
    setRequesting(true);
    try {
      const ticket = await importImageResults(collection, chosen === ALL_FILES ? undefined : chosen);
      follow(ticket.id);
      const id = String(ticket.id);
      toast({ title: ticket.existing ? t('attached', { id }) : t('queued', { id, collection }), variant: 'info' });
    } catch (e) {
      toast({ title: t('createFailed'), description: errorText(e), variant: 'error' });
    } finally {
      setRequesting(false);
    }
  }

  return (
    <StepPanel step={3} title={t('title')} state={results.length ? t('stateFiles', { n: results.length, shown: formatInteger(results.length) }) : t('stateNone')} done={settled?.status === 'done'}>
      <p className="max-w-prose text-sm text-pretty text-foreground">
        {t.rich('intro', { collection, code: (chunks: ReactNode) => <code>{chunks}</code> })}
      </p>
      {results.length > 1 ? (
        <div className="flex w-full max-w-md flex-col gap-1.5">
          <label htmlFor="image-results-file" className="text-sm font-medium text-foreground">{t('file')}</label>
          <Combobox
            id="image-results-file"
            value={chosen}
            onChange={setFile}
            options={fileOptions}
            searchPlaceholder={t('fileSearch')}
            emptyText={t('fileEmpty')}
            disabled={running}
          />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button loading={requesting} disabled={running || results.length === 0} onClick={() => void start()}>
          {requesting ? null : <FileInput aria-hidden="true" />}
          {t('submit')}
        </Button>
        {results.length === 0 ? <p className="text-sm text-pretty text-muted-foreground">{t('noFilesHint')}</p> : null}
      </div>
      {panel}
      {settled?.status === 'failed' ? <ImportRefusal error={settled.error ?? t('failedNoMessage')} /> : null}
      {settled?.status === 'done' ? <ImportOutcome result={settled.result} /> : null}
    </StepPanel>
  );
}
