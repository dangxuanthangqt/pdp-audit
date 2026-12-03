'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { formatInteger } from '@/i18n/format-integer';
import { DecisionFields } from '../fields/decision-fields';
import { ListEditor } from '../fields/keyed-list-table';
import { TextField } from '../fields/text-field';
import { newRid } from '../profile/form-primitives';
import { ChildrenTryResult } from '../try-it/children-try-result';
import { emptyChild, emptyParent, type ChildRow, type CollectionChildrenForm, type ParentRow } from './collection-children-model';
import type { UnitFormProps } from './unit-form-types';

/** The bubbles under one parent, in page order: a handle, a label that may be left out, a decision; Up / Down move them. */
function ChildrenList({ parent, update }: { parent: ParentRow; update: (patch: Partial<ParentRow>) => void }) {
  const t = useTranslations('rulesSharedEdit.children');
  return (
    <ListEditor<ChildRow>
      compact="lines" template="parents[].children" label={t('children')} rows={parent.children} onChange={(children) => update({ children })} hint={t('childrenHint')}
      makeRow={() => emptyChild(newRid(parent.rid))}
    >
      {(row, change) => (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField template="parents[].children[].handle" label={t('handle')} value={row.handle} onChange={(handle) => change({ handle })} />
            <TextField template="parents[].children[].label" label={t('label')} value={row.label} onChange={(label) => change({ label })} />
          </div>
          <DecisionFields template="parents[].children[].decision" value={row.decision} onChange={(decision) => change({ decision })} />
        </div>
      )}
    </ListEditor>
  );
}

/** Bubbles typed in by hand: each parent collection and the bubbles under it. Parents are folded (name · how many bubbles) and searchable; order is kept. */
export function CollectionChildrenFields({ form, onChange }: UnitFormProps<CollectionChildrenForm>) {
  const t = useTranslations('rulesSharedEdit.children');
  const tList = useTranslations('rulesProfileEdit.list');
  return (
    <Panel title={t('title')} id="shared-edit-parents">
      <ListEditor<ParentRow>
        template="parents" label={t('parents')} rows={form.parents} onChange={(parents) => onChange({ parents })} makeRow={() => emptyParent(newRid())} hint={`${t('parentsHint')} ${tList('orderKept')}`}
        search={(row) => row.parent} summary={(row) => (row.parent === '' ? t('unnamed') : t('summary', { name: row.parent, n: row.children.length, shown: formatInteger(row.children.length) }))}
      >
        {(row, update) => (
          <div className="flex min-w-0 flex-col gap-4">
            <TextField template="parents[].parent" label={t('parent')} value={row.parent} onChange={(parent) => update({ parent })} className="max-w-md" />
            <ChildrenList parent={row} update={update} />
            <DecisionFields template="parents[].decision" value={row.decision} onChange={(decision) => update({ decision })} />
          </div>
        )}
      </ListEditor>
      <ChildrenTryResult parents={form.parents} />
    </Panel>
  );
}
