'use client';

import { useTranslations } from 'next-intl';
import { AdvancedDetails } from '../fields/advanced-details';
import { ProfileDescriptionSection } from './profile-description-section';
import { ProfileNotesSection } from './profile-notes-section';
import type { FieldInfo } from './profile-field-info';
import type { ProfileForm } from './profile-form-model';

interface Props {
  description: ProfileForm['description'];
  notes: ProfileForm['notes'];
  onDescription: (description: ProfileForm['description']) => void;
  onNotes: (notes: ProfileForm['notes']) => void;
  info: readonly FieldInfo[];
  /** Open at first: a value here is not the default (Cover / Inside other than "auto", a decision on it, or notes). */
  startOpen: boolean;
}

/** The two rarely used parts of a profile, folded: the Cover / Inside lines of the description, and free notes. */
export function ProfileAdvancedSection({ description, notes, onDescription, onNotes, info, startOpen }: Props) {
  const t = useTranslations('rulesProfileEdit.advanced');
  return (
    <AdvancedDetails title={t('title')} hint={t('profile')} startOpen={startOpen} issuePrefixes={['description', 'notes']}>
      <ProfileDescriptionSection description={description} onChange={onDescription} info={info} />
      <ProfileNotesSection notes={notes} onChange={onNotes} />
    </AdvancedDetails>
  );
}
