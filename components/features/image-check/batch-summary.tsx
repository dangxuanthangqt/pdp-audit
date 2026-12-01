import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { formatTimestamp } from '@/components/features/shared/format';
import { FACTS_CLASS, Fact } from './step-panel';
import type { BatchSummary as Batch } from './image-check-api';

/** The batch folder of the collection: what the last "Chuẩn bị" wrote (manifest summary and the part files). */
export function BatchSummary({ batch }: { batch: Batch }) {
  const t = useTranslations('imageCheck.batch');
  const m = batch.manifest;
  if (!m) return <p className="text-sm text-status-manual">{t('unreadable')}</p>;
  const values = { at: formatTimestamp(m.created_at), prompt: m.prompt_version ?? '', width: String(m.width), dir: `ai-queue/${batch.batch}/` };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-pretty wrap-anywhere text-foreground">
        {t.rich(m.prompt_version ? 'preparedAtWithPrompt' : 'preparedAt', {
          ...values,
          num: (chunks: ReactNode) => <span className="num">{chunks}</span>,
          code: (chunks: ReactNode) => <code>{chunks}</code>,
        })}
      </p>
      <dl aria-label={t('factsLabel')} className={FACTS_CLASS}>
        <Fact label={t('products')} value={m.products} />
        <Fact label={t('images')} value={m.images} />
        <Fact label={t('uniqueImages')} value={m.unique_images} />
        <Fact label={t('parts')} value={batch.parts.length || t('noParts')} />
      </dl>
    </div>
  );
}
