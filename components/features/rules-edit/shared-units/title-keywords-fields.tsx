'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { DecisionFields } from '../fields/decision-fields';
import { EnumSelect } from '../fields/enum-select';
import { ListEditor } from '../fields/keyed-list-table';
import { TextField } from '../fields/text-field';
import { newRid } from '../profile/form-primitives';
import { enumOf } from '../profile/profile-field-info';
import { emptyTitleKeyword, type TitleKeywordRow, type TitleKeywordsForm } from './title-keywords-model';
import type { UnitFormProps } from './unit-form-types';

/** Title keywords that make a product an edge case in any configuration. The order is kept (and changing it is a change). */
export function TitleKeywordsFields({ form, onChange, info }: UnitFormProps<TitleKeywordsForm>) {
  const t = useTranslations('rulesSharedEdit.titleKeywords');
  const tList = useTranslations('rulesProfileEdit.list');
  const tStatus = useTranslations('common.status') as unknown as (key: string) => string;
  const statuses = enumOf(info, 'title_edge_cases[].status').map((value) => ({ value, label: tStatus(value) }));
  return (
    <Panel title={t('title')} id="shared-edit-title-keywords">
      <ListEditor<TitleKeywordRow>
        template="title_edge_cases" label={t('list')} rows={form.rows} onChange={(rows) => onChange({ rows })} makeRow={() => emptyTitleKeyword(newRid())} hint={`${t('hint')} ${tList('orderKept')}`}
      >
        {(row, update) => (
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField template="title_edge_cases[].keyword" label={t('keyword')} value={row.keyword} onChange={(keyword) => update({ keyword })} />
              <EnumSelect template="title_edge_cases[].status" label={t('status')} value={row.status} onChange={(status) => update({ status })} choices={statuses} empty={t('statusNone')} />
            </div>
            <TextField template="title_edge_cases[].reason" label={t('reason')} value={row.reason} onChange={(reason) => update({ reason })} />
            <DecisionFields template="title_edge_cases[].decision" value={row.decision} onChange={(decision) => update({ decision })} />
          </div>
        )}
      </ListEditor>
    </Panel>
  );
}
