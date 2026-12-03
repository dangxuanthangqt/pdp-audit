'use client';

import { useTranslations } from 'next-intl';
import { AdvancedDetails } from '../fields/advanced-details';
import { BoolToggle } from '../fields/bool-toggle';
import { PartIssues } from '../fields/field-error';
import { EnumSelect } from '../fields/enum-select';
import { ListEditor } from '../fields/keyed-list-table';
import { NumberField } from '../fields/number-field';
import { TextField } from '../fields/text-field';
import { emptyDecision, emptyPair, newRid } from './form-primitives';
import type { ManualForm, PriceForm, TitleVariantForm } from './price-form-model';
import { PricePairField } from './price-pair-field';

export interface PriceFieldsProps {
  price: PriceForm;
  onChange: (patch: Partial<PriceForm>) => void;
}

/** Method `fixed`: the two prices, "sold as one item", the prices that a word in the title selects, and the prices above the rule that can still be right. */
export function PriceFieldsFixed({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit');
  const tTable = useTranslations('rules.labels.priceTable');
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-heading">{tTable('prices')}</h3>
        <PartIssues template="price.prices" />
        <PricePairField template="price.prices" value={price.fixed} onChange={(fixed) => onChange({ fixed })} />
      </div>
      <BoolToggle
        template="price.single_item" label={tTable('singleItem')} hint={t('price.singleItemHint')} emptyLabel={t('pair.kindNone')}
        value={price.singleItem === 'unset' ? '' : price.singleItem} onChange={(v) => onChange({ singleItem: v === 'yes' || v === 'no' ? v : 'unset' })}
      />
      <AdvancedDetails title={t('advanced.title')} hint={t('advanced.fixed')} startOpen={price.titleVariants.length > 0 || price.manualPrices.length > 0} issuePrefixes={['price.title_variants', 'price.manual_prices']}>
      <ListEditor
        template="price.title_variants" label={tTable('title_variants')} rows={price.titleVariants} onChange={(titleVariants) => onChange({ titleVariants })}
        makeRow={(): TitleVariantForm => ({ rid: newRid(), keyword: '', name: '', prices: emptyPair(), decision: emptyDecision() })}
      >
        {(row, update) => (
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField template="price.title_variants[].keyword" label={t('row.keyword')} value={row.keyword} onChange={(keyword) => update({ keyword })} />
              <TextField template="price.title_variants[].name" label={t('row.name')} value={row.name} onChange={(name) => update({ name })} />
            </div>
            <PartIssues template="price.title_variants[].prices" />
            <PricePairField template="price.title_variants[].prices" value={row.prices} onChange={(prices) => update({ prices })} />
          </div>
        )}
      </ListEditor>
      <ListEditor
        template="price.manual_prices" label={t('list.manualPrices')} rows={price.manualPrices} onChange={(manualPrices) => onChange({ manualPrices })}
        makeRow={(): ManualForm => ({ rid: newRid(), license: 'non_license', price: '', note: '', decision: emptyDecision() })}
      >
        {(row, update) => (
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <EnumSelect
                template="price.manual_prices[].license" label={t('row.licenseKind')} value={row.license} onChange={(license) => update({ license })}
                choices={[{ value: 'non_license', label: tTable('colNonLicense') }, { value: 'license', label: tTable('colLicense') }]}
              />
              <NumberField integer template="price.manual_prices[].price" label={t('row.price')} value={row.price} onChange={(value) => update({ price: value })} />
              <TextField template="price.manual_prices[].note" label={t('row.note')} value={row.note} onChange={(note) => update({ note })} />
            </div>
          </div>
        )}
      </ListEditor>
      </AdvancedDetails>
    </div>
  );
}
