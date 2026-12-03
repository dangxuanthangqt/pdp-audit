'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { ALIGNED_FIELD_ROWS } from '../fields/aligned-field-rows';
import { NumberField } from '../fields/number-field';
import type { ThresholdsForm } from './thresholds-model';
import type { UnitFormProps } from './unit-form-types';

/** The three numbers every rule shares. Empty is allowed: the key is then absent from the rules. */
export function ThresholdsFields({ form, onChange }: UnitFormProps<ThresholdsForm>) {
  const t = useTranslations('rulesSharedEdit.thresholds');
  return (
    <Panel title={t('title')} id="shared-edit-thresholds">
      <p className="max-w-prose text-sm text-pretty text-muted-foreground">{t('intro')}</p>
      <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${ALIGNED_FIELD_ROWS}`}>
        <NumberField integer template="old_sku_max" label={t('oldSkuMax')} hint={t('oldSkuMaxHint')} value={form.oldSkuMax} onChange={(oldSkuMax) => onChange({ oldSkuMax })} />
        <NumberField integer template="wreath_new_min" label={t('wreathNewMin')} hint={t('wreathNewMinHint')} value={form.wreathNewMin} onChange={(wreathNewMin) => onChange({ wreathNewMin })} />
        <NumberField integer template="min_paragraph_words" label={t('minParagraphWords')} hint={t('minParagraphWordsHint')} value={form.minParagraphWords} onChange={(minParagraphWords) => onChange({ minParagraphWords })} />
      </div>
    </Panel>
  );
}
