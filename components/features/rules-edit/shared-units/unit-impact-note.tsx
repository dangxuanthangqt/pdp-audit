'use client';

import { useTranslations } from 'next-intl';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';

/**
 * The impact number counts products whose check result changes, by running the checks with the new rules. These three settings are
 * not read by any check (they feed the Odoo load, the Season page and the bubble list), so that number is always 0 for them, and
 * "0 products change" must not be read as "nothing is affected".
 */
export const UNITS_OUTSIDE_THE_CHECKS: readonly SharedUnitName[] = ['odoo-columns', 'seasons', 'collection-children'];

export function UnitImpactNote({ unit }: { unit: SharedUnitName }) {
  const t = useTranslations('rulesSharedEdit');
  if (!UNITS_OUTSIDE_THE_CHECKS.includes(unit)) return null;
  return <p className="rounded-card bg-surface p-4 text-sm text-pretty text-foreground shadow-card">{t('impactNote')}</p>;
}
