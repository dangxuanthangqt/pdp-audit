import { Banner } from '@/components/shell/banner';
import type { SeasonView } from '@/lib/views/types';

/** Warns that Part B may be incomplete and lists Odoo SKUs of the occasion that are not in the catalog index. */
export function SeasonPartBNotice({ view }: { view: SeasonView }) {
  const s = view.season;
  const lateStale = s.stale - s.not_loaded;
  return (
    <>
      {s.not_loaded || s.stale ? (
        <Banner variant="warning" title="Danh sách này có thể chưa đầy đủ">
          {s.not_loaded} danh sách collection theo mùa chưa tải
          {lateStale > 0 ? ` và ${lateStale} danh sách cũ hơn 24 giờ` : ''}. Bấm Làm mới danh sách và check.
        </Banner>
      ) : null}
      {s.not_on_site.length ? (
        <p className="text-sm text-pretty text-muted-foreground">
          {s.not_on_site.length} SKU Odoo có dịp này không có trong catalog index (không bán trên site, hoặc index cũ):{' '}
          <span className="num">{s.not_on_site.slice(0, 15).join(', ')}</span>
          {s.not_on_site.length > 15 ? ' …' : ''}
        </p>
      ) : null}
    </>
  );
}
