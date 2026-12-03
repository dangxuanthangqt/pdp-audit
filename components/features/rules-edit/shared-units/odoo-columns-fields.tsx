'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { Panel } from '@/components/features/shared/panel';
import { formatInteger } from '@/i18n/format-integer';
import { DecisionFields } from '../fields/decision-fields';
import { ListEditor } from '../fields/keyed-list-table';
import { TextField } from '../fields/text-field';
import { WordListEditor } from '../fields/word-list-editor';
import { newRid } from '../profile/form-primitives';
import { OdooTryResult } from '../try-it/odoo-try-result';
import { AddOdooColumn } from './add-odoo-column';
import { emptyOdooColumn, type OdooColumnRow, type OdooColumnsForm } from './odoo-columns-model';
import { ReadOnlyField } from './read-only-field';
import type { UnitFormProps } from './unit-form-types';

/**
 * The Odoo columns: which column of the Excel export feeds which field of a product. The field is a name the code reads, so it
 * is shown and not typed; only the column's name (as in the file) and a note change. The fields the load cannot run without are
 * marked in words and have no Delete; "Add column" offers only the fields that have none yet. The columns' order is not a meaning.
 */
export function OdooColumnsFields({ form, onChange, odoo }: UnitFormProps<OdooColumnsForm>) {
  const t = useTranslations('rulesSharedEdit.odoo');
  const missing = odoo.all.filter((field) => !form.columns.some((c) => c.field === field));
  return (
    <>
      <Panel title={t('columnsTitle')} id="shared-edit-odoo-columns">
        <ListEditor<OdooColumnRow>
          compact="lines" reorder={false} template="columns" label={t('columns')} rows={form.columns} onChange={(columns) => onChange({ columns })} hint={t('columnsHint')}
          makeRow={() => emptyOdooColumn(newRid(), missing[0] ?? '')} rowName={(row) => row.field} removable={(row) => !odoo.required.includes(row.field)}
          renderAdd={(add) => (missing.length === 0 ? null : <AddOdooColumn missing={missing} onAdd={(field) => add(emptyOdooColumn(newRid(), field))} />)}
        >
          {(row, update) => (
            <div className="flex min-w-0 flex-col gap-3">
              <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,1fr)]">
                <ReadOnlyField template="columns[].field" label={t('field')} value={row.field} note={odoo.required.includes(row.field) ? t('required') : undefined} />
                <TextField template="columns[].header" label={t('header')} value={row.header} onChange={(header) => update({ header })} />
                <TextField template="columns[].note" label={t('note')} value={row.note} onChange={(note) => update({ note })} />
              </div>
              <DecisionFields template="columns[].decision" value={row.decision} onChange={(decision) => update({ decision })} />
            </div>
          )}
        </ListEditor>
        <OdooTryResult columns={form.columns} />
      </Panel>
      <Panel title={t('notesTitle')} id="shared-edit-odoo-notes">
        <details>
          <summary className={`${SUMMARY} text-sm`}>
            <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
            {t('notesSummary', { n: form.notes.length, shown: formatInteger(form.notes.length) })}
          </summary>
          <div className="mt-3">
            <WordListEditor template="notes" label={t('notes')} itemLabel={t('noteItem')} rows={form.notes} onChange={(notes) => onChange({ notes })} hint={t('notesHint')} />
          </div>
        </details>
      </Panel>
    </>
  );
}
