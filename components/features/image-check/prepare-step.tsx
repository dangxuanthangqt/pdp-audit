'use client';

import { PackageOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { prepareImageCheck, type ImagePreparePayload } from '@/components/features/shared/api-client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { formatInteger } from '@/i18n/format-integer';
import { BatchSummary } from './batch-summary';
import type { BatchSummary as Batch } from './image-check-api';
import { PrepareOutcome } from './prepare-outcome';
import { StepPanel } from './step-panel';
import { useImageCheckErrorText } from './use-image-check-error-text';
import { useImageJob } from './use-image-job';
import type { ImageCheckCollection } from './load-image-check';

interface PrepareStepProps {
  collections: readonly ImageCheckCollection[];
  collection: string;
  onCollection: (handle: string) => void;
  batch: Batch | null;
  /** The prepare job ended: the batch folder and the progress changed. */
  onFinished: () => void;
}

const LIMIT_MAX = 10_000;
const SENTIMENT = ['all', 'only', 'exclude'] as const;
/** One label style for every field and checkbox of the form (the project's "Thu gọn các dòng đạt" label). */
const FIELD_LABEL = 'text-sm font-medium text-foreground';

/** Step 1: choose what to check and write the batch folder (job image-prepare). The typed values stay when the API refuses. */
export function PrepareStep({ collections, collection, onCollection, batch, onFinished }: PrepareStepProps) {
  const t = useTranslations('imageCheck.prepare');
  const errorText = useImageCheckErrorText();
  const { toast } = useToast();
  const [bubbles, setBubbles] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [sentiment, setSentiment] = useState<ImagePreparePayload['sentiment']>('all');
  const [limit, setLimit] = useState('');
  const [limitInvalid, setLimitInvalid] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const collectionOptions = useMemo(
    () => collections.map((c) => ({ value: c.handle, label: t('collectionOption', { title: c.title, handle: c.handle, n: c.products, shown: formatInteger(c.products) }) })),
    [collections, t],
  );
  const { running, follow, reset, settled, panel } = useImageJob({ onSettled: onFinished });

  /** The outcome shown belongs to the collection it was prepared for: a new collection starts clean. */
  function changeCollection(handle: string) {
    reset();
    onCollection(handle);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const max = limit.trim() === '' ? null : Number(limit);
    if (max !== null && (!Number.isInteger(max) || max < 1 || max > LIMIT_MAX)) {
      setLimitInvalid(true);
      return;
    }
    setLimitInvalid(false);
    setRequesting(true);
    try {
      const ticket = await prepareImageCheck({ collection, bubbles, onlyChanged, sentiment, limit: max });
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
    <StepPanel step={1} title={t('title')} state={batch?.manifest ? t('stateReady') : t('stateNone')} done={batch?.manifest != null}>
      <p className="max-w-prose text-sm text-pretty text-foreground">
        {t.rich('intro', { code: (chunks: ReactNode) => <code>{chunks}</code> })}
      </p>
      <form onSubmit={(e) => void submit(e)} noValidate aria-label={t('formLabel')} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:min-w-64 sm:flex-1 sm:max-w-md">
            <label htmlFor="image-collection" className={FIELD_LABEL}>{t('collection')}</label>
            <Combobox
              id="image-collection"
              value={collection}
              onChange={changeCollection}
              options={collectionOptions}
              placeholder={t('collectionPlaceholder')}
              searchPlaceholder={t('collectionSearch')}
              emptyText={t('collectionEmpty')}
              disabled={running}
            />
          </div>
          <div className="flex w-full flex-col gap-1.5 sm:w-44">
            <label htmlFor="image-sentiment" className={FIELD_LABEL}>{t('sentiment')}</label>
            <Select id="image-sentiment" value={sentiment} onChange={(e) => setSentiment(e.target.value as ImagePreparePayload['sentiment'])}>
              {SENTIMENT.map((value) => <option key={value} value={value}>{t(`sentimentOptions.${value}`)}</option>)}
            </Select>
          </div>
          <div className="flex w-full flex-col gap-1.5 sm:w-44">
            <label htmlFor="image-limit" className={FIELD_LABEL}>{t('limit')}</label>
            <Input
              id="image-limit" inputMode="numeric" autoComplete="off" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={t('limitPlaceholder')}
              aria-invalid={limitInvalid || undefined} aria-describedby={limitInvalid ? 'image-limit-error' : undefined}
            />
          </div>
        </div>
        <div className="-ml-3 flex flex-wrap gap-x-6">
          <div className="flex items-center [&>label:first-child]:shrink-0">
            <Checkbox id="image-only-changed" aria-label={t('onlyChanged')} checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />
            <label htmlFor="image-only-changed" className={`${FIELD_LABEL} cursor-pointer text-pretty`}>{t('onlyChanged')}</label>
          </div>
          <div className="flex items-center [&>label:first-child]:shrink-0">
            <Checkbox id="image-bubbles" aria-label={t('bubbles')} checked={bubbles} onChange={(e) => setBubbles(e.target.checked)} />
            <label htmlFor="image-bubbles" className={`${FIELD_LABEL} cursor-pointer text-pretty`}>{t('bubbles')}</label>
          </div>
        </div>
        {limitInvalid ? <p id="image-limit-error" role="alert" className="text-sm font-semibold text-status-fail">{t('limitInvalid', { max: formatInteger(LIMIT_MAX) })}</p> : null}
        <div>
          <Button type="submit" loading={requesting} disabled={running || collection === ''}>
            {requesting ? null : <PackageOpen aria-hidden="true" />}
            {t('submit')}
          </Button>
        </div>
      </form>
      {panel}
      <PrepareOutcome result={settled?.status === 'done' ? settled.result : null} />
      {batch ? <BatchSummary batch={batch} /> : null}
    </StepPanel>
  );
}
