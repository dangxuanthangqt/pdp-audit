'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { DecisionFields } from '../fields/decision-fields';
import { EnumSelect } from '../fields/enum-select';
import { PartIssues } from '../fields/field-error';
import { TextField } from '../fields/text-field';
import { WordListEditor } from '../fields/word-list-editor';
import type { NameForm, NameKind } from './profile-form-model';

interface Props {
  name: NameForm;
  onChange: (patch: Partial<NameForm>) => void;
  /** Names of the sets of shared/naming (the choices of "shared pattern set"). */
  patternSets: readonly string[];
  changedHint: boolean;
}

const KINDS: readonly Exclude<NameKind, 'none'>[] = ['patterns', 'pattern_set', 'pass_all'];

/** The name rule: one of three kinds (own patterns, a shared set, no name check) or none. The two kinds not chosen keep what was typed. */
export function ProfileNameSection({ name, onChange, patternSets, changedHint }: Props) {
  const t = useTranslations('rulesProfileEdit');
  const tName = useTranslations('rules.productTypes.detail');
  const tKind = useTranslations('rules.labels.nameKind');
  return (
    <Panel title={tName('name')} id="profile-name">
      <PartIssues template="name" />
      <EnumSelect
        template="name.kind" label={t('name.kind')} value={name.kind === 'none' ? '' : name.kind} onChange={(kind) => onChange({ kind: (kind || 'none') as NameKind })}
        choices={KINDS.map((value) => ({ value, label: tKind(value) }))} empty={t('name.kindNone')} hint={name.kind === 'none' ? t('name.kindNoneNote') : undefined} className="max-w-xl"
      />
      {name.kind === 'patterns' ? (
        <WordListEditor
          template="name.patterns" label={t('name.patterns')} itemLabel={t('name.pattern')} rows={name.patterns} onChange={(patterns) => onChange({ patterns })}
          hint={t('name.patternsHint', { tokenName: '{name}', tokenN: '{n}', tokenRecipient: '{recipient}' })}
        />
      ) : null}
      {name.kind === 'pattern_set' ? (
        <EnumSelect
          template="name.pattern_set" label={t('name.set')} value={name.setName} onChange={(setName) => onChange({ setName })}
          choices={patternSets.map((value) => ({ value, label: value }))} empty={t('name.setChoose')} className="max-w-xl"
        />
      ) : null}
      {name.kind === 'pass_all' ? <p className="text-sm text-pretty text-muted-foreground">{t('name.passAll')}</p> : null}
      {name.kind === 'none' ? null : <TextField template="name.note" label={t('name.note')} value={name.note} onChange={(note) => onChange({ note })} />}
      {name.kind === 'none' ? null : <DecisionFields template="name.decision" value={name.decision} onChange={(decision) => onChange({ decision })} changedHint={changedHint} />}
    </Panel>
  );
}
