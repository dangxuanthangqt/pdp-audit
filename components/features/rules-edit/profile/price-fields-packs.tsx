'use client';

import { useTranslations } from 'next-intl';
import { AdvancedDetails } from '../fields/advanced-details';
import { ListEditor } from '../fields/keyed-list-table';
import { NumberField } from '../fields/number-field';
import { TextField } from '../fields/text-field';
import { emptyPair, newRid } from './form-primitives';
import type { PriceFieldsProps } from './price-fields-fixed';
import type { PackForm, SizedForm } from './price-form-model';
import { PricePairField } from './price-pair-field';

interface SizedListProps {
  /** `price.by_pack_size` or `price.fixed_by_pack_size`. */
  template: string;
  label: string;
  rows: readonly SizedForm[];
  onChange: (rows: SizedForm[]) => void;
}

/** Prices by pack size (one row per size). */
function SizedList({ template, label, rows, onChange }: SizedListProps) {
  const t = useTranslations('rulesProfileEdit.row');
  return (
    <ListEditor template={template} label={label} rows={rows} onChange={onChange} makeRow={(): SizedForm => ({ rid: newRid(), size: '', pair: emptyPair() })}>
      {(row, update) => (
        <div className="flex flex-col gap-3">
          <NumberField integer className="max-w-40" template={`${template}[].size`} label={t('size')} value={row.size} onChange={(size) => update({ size })} />
          <PricePairField template={`${template}[]`} value={row.pair} onChange={(pair) => update({ pair })} />
        </div>
      )}
    </ListEditor>
  );
}

/** Method `by_pack_size`: a price for each pack size. */
export function PriceFieldsBySize({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rules.labels.priceTable');
  return <SizedList template="price.by_pack_size" label={t('by_pack_size')} rows={price.bySize} onChange={(bySize) => onChange({ bySize })} />;
}

/** The packs of a profile: the first that matches, from the top, gives the price. */
export function PackList({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit');
  const tTable = useTranslations('rules.labels.priceTable');
  const makeRow = (): PackForm => ({ rid: newRid(), name: '', subtype: '', size: '', pair: emptyPair() });
  return (
    <ListEditor template="price.packs" label={tTable('packs')} rows={price.packs} onChange={(packs) => onChange({ packs })} makeRow={makeRow} hint={t('list.orderFirstMatch')}>
      {(row, update) => (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField template="price.packs[].name" label={t('row.name')} value={row.name} onChange={(name) => update({ name })} />
            <TextField template="price.packs[].subtype" label={t('row.subtype')} value={row.subtype} onChange={(subtype) => update({ subtype })} />
            <NumberField integer template="price.packs[].size" label={t('row.size')} value={row.size} onChange={(size) => update({ size })} />
          </div>
          <PricePairField amount template="price.packs[]" value={row.pair} onChange={(pair) => update({ pair })} />
        </div>
      )}
    </ListEditor>
  );
}

/** Method `peer_mode`: no fixed price; prices by pack size and packs may still be given. */
export function PriceFieldsPeer({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rules.labels.priceTable');
  const tAdvanced = useTranslations('rulesProfileEdit.advanced');
  return (
    <div className="flex flex-col gap-5">
      <AdvancedDetails title={tAdvanced('title')} hint={tAdvanced('sized')} startOpen={price.fixedBySize.length > 0} issuePrefixes={['price.fixed_by_pack_size']}>
        <SizedList template="price.fixed_by_pack_size" label={t('fixed_by_pack_size')} rows={price.fixedBySize} onChange={(fixedBySize) => onChange({ fixedBySize })} />
      </AdvancedDetails>
      <PackList price={price} onChange={onChange} />
    </div>
  );
}
