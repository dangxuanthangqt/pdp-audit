'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { DecisionFields } from '../fields/decision-fields';
import { EnumSelect } from '../fields/enum-select';
import { PartIssues } from '../fields/field-error';
import type { ProfileForm } from './profile-form-model';
import { useChoices, type FieldInfo } from './profile-field-info';

interface Props {
  description: ProfileForm['description'];
  onChange: (description: ProfileForm['description']) => void;
  info: readonly FieldInfo[];
  changedHint: boolean;
}

/** Cover / Inside lines in the description: one of five (the default, "decided by the app", is no description at all). */
export function ProfileDescriptionSection({ description, onChange, info, changedHint }: Props) {
  const t = useTranslations('rulesProfileEdit');
  const tDetail = useTranslations('rules.productTypes.detail');
  const choices = useChoices(info, 'description.cover_inside', 'coverInside');
  return (
    <Panel title={tDetail('description')} id="profile-description">
      <PartIssues template="description" />
      <EnumSelect
        template="description.cover_inside" label={t('description.coverInside')} value={description.coverInside}
        onChange={(coverInside) => onChange({ ...description, coverInside: coverInside as typeof description.coverInside })} choices={choices} className="max-w-xl"
      />
      <DecisionFields template="description.decision" value={description.decision} onChange={(decision) => onChange({ ...description, decision })} changedHint={changedHint} />
    </Panel>
  );
}
