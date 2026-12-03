'use client';

import { useTranslations } from 'next-intl';
import { AdvancedDetails } from '../fields/advanced-details';
import { ListEditor } from '../fields/keyed-list-table';
import { TextField } from '../fields/text-field';
import { emptyPair, newRid } from './form-primitives';
import type { PriceFieldsProps } from './price-fields-fixed';
import type { BundleForm } from './price-form-model';
import { PackList } from './price-fields-packs';
import { PricePairField } from './price-pair-field';

/** The card + bouquet bundles of the `pack` method (one fixed price for each pair of card and bouquet). */
function BundleList({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit.row');
  const tTable = useTranslations('rules.labels.priceTable');
  const makeRow = (): BundleForm => ({ rid: newRid(), name: '', card: '', bouquet: '', pair: emptyPair() });
  return (
    <ListEditor template="price.card_bouquet_bundles" label={tTable('card_bouquet_bundles')} rows={price.bundles} onChange={(bundles) => onChange({ bundles })} makeRow={makeRow}>
      {(row, update) => (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField template="price.card_bouquet_bundles[].name" label={t('name')} value={row.name} onChange={(name) => update({ name })} />
            <TextField template="price.card_bouquet_bundles[].card" label={t('card')} value={row.card} onChange={(card) => update({ card })} />
            <TextField template="price.card_bouquet_bundles[].bouquet" label={t('bouquet')} value={row.bouquet} onChange={(bouquet) => update({ bouquet })} />
          </div>
          <PricePairField amount template="price.card_bouquet_bundles[]" value={row.pair} onChange={(pair) => update({ pair })} />
        </div>
      )}
    </ListEditor>
  );
}

/** Method `pack`: the packs, then the bundles. A pack or bundle that matches gives the fixed price. */
export function PriceFieldsPack({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit.advanced');
  return (
    <div className="flex flex-col gap-5">
      <PackList price={price} onChange={onChange} />
      <AdvancedDetails title={t('title')} hint={t('bundles')} startOpen={price.bundles.length > 0} issuePrefixes={['price.card_bouquet_bundles']}>
        <BundleList price={price} onChange={onChange} />
      </AdvancedDetails>
    </div>
  );
}
