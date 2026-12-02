'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import type { SpellingForm } from './spelling-model';
import type { UnitFormProps } from './unit-form-types';
import { WordsField } from './words-field';

/** The two spell-check lists, kept apart (merging them would change a check). Long: compact rows and a search box. */
export function SpellingFields({ form, onChange }: UnitFormProps<SpellingForm>) {
  const t = useTranslations('rulesSharedEdit.spelling');
  return (
    <>
      <Panel title={t('brandTitle')} id="shared-edit-brand-words">
        <WordsField template="brand_words" label={t('brandWords')} itemLabel={t('word')} words={form.brand} onChange={(brand) => onChange({ brand })} hint={t('hint')} />
      </Panel>
      <Panel title={t('descriptionTitle')} id="shared-edit-description-words">
        <WordsField template="description_words" label={t('descriptionWords')} itemLabel={t('word')} words={form.description} onChange={(description) => onChange({ description })} hint={t('hint')} />
      </Panel>
    </>
  );
}
