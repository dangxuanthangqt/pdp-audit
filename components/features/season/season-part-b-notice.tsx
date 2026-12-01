import { useTranslations } from 'next-intl';
import { Banner } from '@/components/shell/banner';
import { formatInteger } from '@/i18n/format-integer';
import type { SeasonView } from '@/lib/views/types';

/** Warns that Part B may be incomplete and lists Odoo SKUs of the occasion that are not in the catalog index. */
export function SeasonPartBNotice({ view }: { view: SeasonView }) {
  const t = useTranslations('season.partB');
  const s = view.season;
  const lateStale = s.stale - s.not_loaded;
  const notLoaded = { notLoaded: s.not_loaded, notLoadedShown: formatInteger(s.not_loaded) };
  return (
    <>
      {s.not_loaded || s.stale ? (
        <Banner variant="warning" title={t('incompleteTitle')}>
          {lateStale > 0 ? t('incompleteStale', { ...notLoaded, stale: lateStale, staleShown: formatInteger(lateStale) }) : t('incomplete', notLoaded)}
        </Banner>
      ) : null}
      {s.not_on_site.length ? (
        <p className="text-sm text-pretty text-muted-foreground">
          {t.rich('notOnSite', {
            n: s.not_on_site.length,
            shown: formatInteger(s.not_on_site.length),
            skus: s.not_on_site.slice(0, 15).join(', '),
            num: (chunks) => <span className="num">{chunks}</span>,
          })}
          {s.not_on_site.length > 15 ? ' …' : ''}
        </p>
      ) : null}
    </>
  );
}
