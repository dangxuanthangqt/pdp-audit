import { useTranslations } from 'next-intl';
import { formatDay, formatTimestamp } from '@/components/features/shared/format';
import type { OdooDataSource } from './load-odoo-data';

/** "File X · xuất ngày … · nạp lúc …": which Odoo file the data on the page comes from. */
export function OdooSourceLine({ source }: { source: OdooDataSource }) {
  const t = useTranslations('sources.odooData.source');
  const num = (chunks: React.ReactNode) => <span className="num">{chunks}</span>;
  return (
    <p className="max-w-[90ch] text-sm text-pretty text-muted-foreground">
      {t.rich('file', { name: source.name ?? '–', num })}
      {source.date ? <> · {t.rich('exportedOn', { day: formatDay(source.date), num })}</> : null}
      {source.loaded_at ? <> · {t.rich('loadedAt', { at: formatTimestamp(source.loaded_at), num })}</> : null}
    </p>
  );
}
