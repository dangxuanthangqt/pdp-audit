'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { emptyPair, newRid } from '../profile/form-primitives';
import { repeatedKeys, type MapRow } from '../profile/price-form-model';
import { PricePairField } from '../profile/price-pair-field';
import { ListEditor } from './keyed-list-table';
import { TextField } from './text-field';

interface MapTableProps {
  /** The schema's path of the map (`price.variants`, `price.by_variant_keyword`): an entry is `<path>.*`. */
  template: string;
  label: string;
  keyLabel: string;
  rows: readonly MapRow[];
  onChange: (rows: MapRow[]) => void;
  hint?: ReactNode;
}

/**
 * A map as rows: a key and a pair of prices. Not ordered (the order of keys is not a change), so no Up / Down. An empty
 * or numeric key is the server's to refuse; a repeated key never reaches it (JSON holds one value per key), so the form
 * says it itself (`repeatedKeys`) and does not let the change be reviewed.
 */
export function MapTable({ template, label, keyLabel, rows, onChange, hint }: MapTableProps) {
  const t = useTranslations('rulesProfileEdit.map');
  const repeated = repeatedKeys(rows);
  const makeRow = (): MapRow => ({ rid: newRid(), key: '', prices: emptyPair() });
  return (
    <ListEditor isMap reorder={false} template={template} label={label} rows={rows} onChange={onChange} hint={hint ?? t('hint')} makeRow={makeRow}>
      {(row, update) => (
        <div className="flex flex-col gap-3">
          <TextField template={`${template}.*.key`} label={keyLabel} value={row.key} onChange={(key) => update({ key })} localError={repeated.has(row.key) ? t('duplicateKey') : undefined} className="max-w-sm" />
          <PricePairField template={`${template}.*`} value={row.prices} onChange={(prices) => update({ prices })} />
        </div>
      )}
    </ListEditor>
  );
}
