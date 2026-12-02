'use client';

import { useTranslations } from 'next-intl';
import { PartIssues } from '../fields/field-error';
import { MapTable } from '../fields/map-table';
import type { PriceFieldsProps } from './price-fields-fixed';
import { PricePairField } from './price-pair-field';

/** Method `variants`: one pair of prices per sub-type (standard, removable, …). */
export function PriceFieldsVariants({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit');
  const tTable = useTranslations('rules.labels.priceTable');
  return <MapTable template="price.variants" label={tTable('variants')} keyLabel={t('map.variantKey')} rows={price.variants} onChange={(variants) => onChange({ variants })} />;
}

/** Method `by_variant_keyword`: one pair of prices per keyword of the variant. */
export function PriceFieldsByKeyword({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit');
  const tTable = useTranslations('rules.labels.priceTable');
  return <MapTable template="price.by_variant_keyword" label={tTable('by_variant_keyword')} keyLabel={t('map.keywordKey')} rows={price.byKeyword} onChange={(byKeyword) => onChange({ byKeyword })} />;
}

/** Method `wreath_age`: two fixed rows, new and old wreaths (not a list: nothing to add or move). */
export function PriceFieldsWreath({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit.wreath');
  return (
    <div className="flex flex-col gap-5">
      <PartIssues template="price.variants" />
      {([['new', 'wreathNew'], ['old', 'wreathOld']] as const).map(([key, field]) => (
        <div key={key} className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <h3 className="text-sm font-medium text-heading">{t(key)}</h3>
          <PartIssues template={`price.variants.${key}`} />
          <PricePairField template={`price.variants.${key}`} value={price[field]} onChange={(value) => onChange({ [field]: value })} />
        </div>
      ))}
    </div>
  );
}
