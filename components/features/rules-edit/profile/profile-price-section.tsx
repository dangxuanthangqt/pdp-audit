'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { DecisionFields } from '../fields/decision-fields';
import { EnumSelect } from '../fields/enum-select';
import { PartIssues } from '../fields/field-error';
import type { PriceForm } from './price-form-model';
import { PriceMethodFields } from './price-method-fields';
import { useChoices, useLooseTranslations, type FieldInfo } from './profile-field-info';

interface Props {
  price: PriceForm;
  onChange: (patch: Partial<PriceForm>) => void;
  info: readonly FieldInfo[];
  /** The method the profile had when the page opened ('' = none): a change of method is said under the box. */
  startMethod: PriceForm['method'];
  changedHint: boolean;
}

/** Price method (8, or none), a sentence about the chosen one, the boxes of that method, the decision of the price. */
export function ProfilePriceSection({ price, onChange, info, startMethod, changedHint }: Props) {
  const t = useTranslations('rulesProfileEdit');
  const label = useLooseTranslations('rules.labels');
  const tHint = useTranslations('rulesProfileEdit.price.hint') as unknown as (key: string) => string;
  const methods = useChoices(info, 'price.method', 'priceMethod');
  const hint = price.method === '' ? t('price.methodNoneNote') : tHint(price.method);
  const switched = startMethod !== '' && price.method !== startMethod;
  return (
    <Panel title={t('section.price')} id="profile-price">
      <PartIssues template="price" />
      <EnumSelect template="price.method" label={t('price.method')} value={price.method} onChange={(method) => onChange({ method: method as PriceForm['method'] })} choices={methods} empty={t('price.methodNone')} hint={hint} className="max-w-xl" />
      {switched ? <p role="status" className="text-sm text-pretty text-muted-foreground">{t('price.switched', { old: label(`priceMethod.${startMethod}`) })}</p> : null}
      <p className="text-xs text-pretty text-muted-foreground">{t('pair.hint')} {t('pair.oldNewHint')}</p>
      <PriceMethodFields price={price} onChange={onChange} />
      <DecisionFields template="price.decision" value={price.decision} onChange={(decision) => onChange({ decision })} changedHint={changedHint} />
    </Panel>
  );
}
