'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { formatInteger } from '@/i18n/format-integer';
import { DecisionFields } from '../fields/decision-fields';
import { ListEditor } from '../fields/keyed-list-table';
import { TextField } from '../fields/text-field';
import { newRid } from '../profile/form-primitives';
import { emptyRecipient, type RecipientRow, type RecipientsForm } from './recipients-model';
import type { UnitFormProps } from './unit-form-types';
import { WordsField } from './words-field';

/**
 * Recipients: the words that may stand in front of a recipient, and each recipient with the words accepted after "Sentiment Set
 * for …". Many recipients: each row is folded (name · how many words), there is a search box, and a row with an issue opens by itself.
 */
export function RecipientsFields({ form, onChange }: UnitFormProps<RecipientsForm>) {
  const t = useTranslations('rulesSharedEdit.recipients');
  const tList = useTranslations('rulesProfileEdit.list');
  return (
    <>
      <Panel title={t('prefixesTitle')} id="shared-edit-language-prefixes">
        <WordsField template="language_prefixes" label={t('prefixes')} itemLabel={t('prefix')} words={form.prefixes} onChange={(prefixes) => onChange({ prefixes })} hint={t('prefixesHint')} />
      </Panel>
      <Panel title={t('listTitle')} id="shared-edit-recipients">
        <ListEditor<RecipientRow>
          template="recipients" label={t('list')} rows={form.recipients} onChange={(recipients) => onChange({ recipients })} makeRow={() => emptyRecipient(newRid())} hint={tList('orderKept')}
          search={(row) => row.recipient} summary={(row) => (row.recipient === '' ? t('unnamed') : t('summary', { name: row.recipient, n: row.words.rows.length, shown: formatInteger(row.words.rows.length) }))}
        >
          {(row, update) => (
            <div className="flex flex-col gap-3">
              <TextField template="recipients[].recipient" label={t('recipient')} value={row.recipient} onChange={(recipient) => update({ recipient })} className="max-w-md" />
              <WordsField template="recipients[].words" label={t('words')} itemLabel={t('word')} words={row.words} onChange={(words) => update({ words })} hint={t('wordsHint')} parentRid={row.rid} />
              <DecisionFields template="recipients[].decision" value={row.decision} onChange={(decision) => update({ decision })} />
            </div>
          )}
        </ListEditor>
      </Panel>
    </>
  );
}
