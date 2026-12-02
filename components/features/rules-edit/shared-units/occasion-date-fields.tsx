'use client';

import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { FieldShell } from '../fields/field-shell';
import { TextField } from '../fields/text-field';
import type { OccasionRow } from './seasons-model';

interface Props {
  row: OccasionRow;
  onChange: (patch: Partial<OccasionRow>) => void;
}

/**
 * The date of an occasion: three boxes, always all there (a hidden choice would drop a value without saying so). The calendar
 * reads the first that has a value: one day, then range, then rule. Dates are written month-day (`12-25`), the rule in words (`4th thu nov`).
 */
export function OccasionDateFields({ row, onChange }: Props) {
  const t = useTranslations('rulesSharedEdit.seasons');
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 rounded-xl bg-item-hover p-3">
      <legend className="sr-only">{t('dateTitle')}</legend>
      <p className="text-sm font-medium text-foreground" aria-hidden="true">{t('dateTitle')}</p>
      <p className="text-xs text-pretty text-muted-foreground">{t('dateHint')}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TextField template="occasions[].fixed" label={t('fixed')} hint={t('fixedHint')} value={row.fixed} onChange={(fixed) => onChange({ fixed })} />
        <FieldShell template="occasions[].range" group label={t('range')} hint={t('rangeHint')}>
          {(control) => (
            <div className="grid grid-cols-2 gap-2">
              <Input {...control} id={`${control.id}-from`} aria-label={t('rangeFrom')} placeholder={t('rangeFrom')} lang="en" spellCheck={false} autoComplete="off" value={row.rangeFrom} onChange={(e) => onChange({ rangeFrom: e.target.value })} />
              <Input aria-invalid={control['aria-invalid']} aria-describedby={control['aria-describedby']} aria-label={t('rangeTo')} placeholder={t('rangeTo')} lang="en" spellCheck={false} autoComplete="off" value={row.rangeTo} onChange={(e) => onChange({ rangeTo: e.target.value })} />
            </div>
          )}
        </FieldShell>
        <TextField template="occasions[].rule" label={t('rule')} hint={t('ruleHint')} value={row.rule} onChange={(rule) => onChange({ rule })} />
      </div>
    </fieldset>
  );
}
