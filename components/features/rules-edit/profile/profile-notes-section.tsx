'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { WordListEditor } from '../fields/word-list-editor';
import type { TextRow } from './price-form-model';

/** Free notes about the profile (English text, kept as in the rules). */
export function ProfileNotesSection({ notes, onChange }: { notes: TextRow[]; onChange: (notes: TextRow[]) => void }) {
  const t = useTranslations('rulesProfileEdit.notes');
  const tDetail = useTranslations('rules.productTypes.detail');
  return (
    <Panel title={tDetail('notes')} id="profile-notes">
      <WordListEditor template="notes" label={tDetail('notes')} itemLabel={t('note')} rows={notes} onChange={onChange} hint={t('hint')} />
    </Panel>
  );
}
