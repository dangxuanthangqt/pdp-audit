'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { DecisionFields } from '../fields/decision-fields';
import { ListEditor } from '../fields/keyed-list-table';
import { TextField } from '../fields/text-field';
import { newRid } from '../profile/form-primitives';
import { emptyTrademark, setNamesRepeat, type NamingForm, type TrademarkRow } from './naming-model';
import { PatternSetsFields } from './pattern-sets-fields';
import type { UnitFormProps } from './unit-form-types';
import { WordsField } from './words-field';

/** Naming: the shared pattern sets, the trademarks (a word and the form it must take, order kept) and the capitalization whitelist. */
export function NamingFields({ form, onChange }: UnitFormProps<NamingForm>) {
  const t = useTranslations('rulesSharedEdit.naming');
  const tList = useTranslations('rulesProfileEdit.list');
  return (
    <>
      <Panel title={t('setsTitle')} id="shared-edit-pattern-sets">
        <PatternSetsFields sets={form.sets} onChange={(sets) => onChange({ sets })} repeatedNames={setNamesRepeat(form)} />
      </Panel>
      <Panel title={t('trademarksTitle')} id="shared-edit-trademarks">
        <ListEditor<TrademarkRow>
          template="trademarks" label={t('trademarks')} rows={form.trademarks} onChange={(trademarks) => onChange({ trademarks })}
          makeRow={() => emptyTrademark(newRid())} hint={`${t('trademarksHint')} ${tList('orderKept')}`}
        >
          {(row, update) => (
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField template="trademarks[].word" label={t('word')} value={row.word} onChange={(word) => update({ word })} />
                <TextField template="trademarks[].form" label={t('form')} value={row.form} onChange={(next) => update({ form: next })} />
              </div>
              <DecisionFields template="trademarks[].decision" value={row.decision} onChange={(decision) => update({ decision })} />
            </div>
          )}
        </ListEditor>
      </Panel>
      <Panel title={t('whitelistTitle')} id="shared-edit-capitalization">
        <WordsField template="capitalization_whitelist" label={t('whitelist')} itemLabel={t('whitelistWord')} words={form.whitelist} onChange={(whitelist) => onChange({ whitelist })} hint={t('whitelistHint')} />
      </Panel>
    </>
  );
}
