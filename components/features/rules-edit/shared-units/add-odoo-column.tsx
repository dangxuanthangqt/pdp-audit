'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';

/** "Add column": a choice among the Odoo fields that have no column yet (a field cannot get two, and a name that is not a field means nothing to the code). */
export function AddOdooColumn({ missing, onAdd }: { missing: readonly string[]; onAdd: (field: string) => void }) {
  const t = useTranslations('rulesSharedEdit.odoo');
  const id = useId();
  const [picked, setPicked] = useState('');
  const field = missing.includes(picked) ? picked : (missing[0] ?? '');
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium text-foreground">{t('addField')}</label>
        <Select id={id} lang="en" value={field} onChange={(e) => setPicked(e.target.value)} className="min-w-56 font-mono">
          {missing.map((name) => <option key={name} value={name}>{name}</option>)}
        </Select>
      </div>
      <Button variant="secondary" size="sm" aria-label={t('addLabel', { field })} onClick={() => onAdd(field)}>
        <Plus aria-hidden="true" />
        {t('add')}
      </Button>
    </div>
  );
}
