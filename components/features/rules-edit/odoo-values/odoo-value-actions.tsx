'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@/components/ui/button';
import type { TrackedOdooField } from '@/lib/odoo-values/tracked-odoo-fields';
import { sharedUnitEditHref } from '../rules-edit-routes';

export interface ActionRow {
  field: TrackedOdooField;
  value: string;
  isNew: boolean;
}

interface Props {
  row: ActionRow;
  onSeen: () => void;
  onCreate: () => void;
}

/** The shared setting a recipient / occasion value is added in (the form of phase 06 opens; the person types the value there). */
const SHARED_FORM = { recipient: 'recipients', occasion: 'seasons' } as const;

/**
 * What one row of the "New Odoo values" block can do: "Mark as seen" (only a value still `new`: a configuration that merely
 * lacks a profile has nothing to mark), "Create profile" (a configuration), "Add to Recipients / Occasions" (those two fields).
 * The accessible names start with the visible text and carry the value, so rows can be told apart.
 */
export function OdooValueActions({ row, onSeen, onCreate }: Props) {
  const t = useTranslations('rulesOdooNotes');
  const tField = useTranslations('odooValues.fields');
  const shared = row.field === 'recipient' || row.field === 'occasion' ? row.field : null;
  return (
    <div data-actions="" className="flex flex-wrap gap-2">
      {row.isNew ? (
        <Button variant="secondary" size="sm" onClick={onSeen} aria-label={t('seen.label', { field: tField(row.field), value: row.value })}>
          {t('seen.button')}
        </Button>
      ) : null}
      {row.field === 'product_configuration' ? (
        <Button variant="secondary" size="sm" onClick={onCreate} aria-label={t('create.label', { value: row.value })}>
          {t('create.button')}
        </Button>
      ) : null}
      {shared ? (
        <Link
          href={sharedUnitEditHref(SHARED_FORM[shared])} className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          aria-label={t('shared.label', { action: t(`shared.${shared}`), value: row.value })}
        >
          {t(`shared.${shared}`)}
        </Link>
      ) : null}
    </div>
  );
}
