import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Banner } from '@/components/shell/banner';
import { formatInteger } from '@/i18n/format-integer';

/** On the add page opened from a new Odoo configuration: where the filled-in configuration came from (and how many loaded products carry it). */
export function FromOdooValueBanner({ configuration, products }: { configuration: string; products: number | null }) {
  const t = useTranslations('rulesProfileEdit.fromOdoo');
  const tags = { en: (chunks: ReactNode) => <span lang="en">{chunks}</span>, num: (chunks: ReactNode) => <span className="num">{chunks}</span> };
  return (
    <Banner variant="info" title={t('title')}>
      {products === null ? t.rich('bodyNoCount', { value: configuration, ...tags }) : t.rich('body', { value: configuration, n: products, shown: formatInteger(products), ...tags })}
    </Banner>
  );
}
