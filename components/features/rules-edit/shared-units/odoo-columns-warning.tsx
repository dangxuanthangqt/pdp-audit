'use client';

import { useTranslations } from 'next-intl';
import { Banner } from '@/components/shell/banner';

/**
 * Shown on the whole page, in the form and in the review, and it cannot be closed: a wrong column name here breaks the next
 * Odoo file the app loads, and the check cannot tell (it does not see the Excel file).
 */
export function OdooColumnsWarning() {
  const t = useTranslations('rulesSharedEdit.odoo');
  return (
    <Banner variant="warning" title={t('warningTitle')}>
      {t('warningBody')}
    </Banner>
  );
}
