import { Library } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { buttonVariants } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { DashboardCollection } from '@/lib/views/types';

const MAX_CELLS = 8;

interface Cell {
  handle: string;
  title: string;
  fail: number;
  products: number;
  rate: number;
}

/** Heat step by fail rate (mock heatBg): 0 = --item-hover, 1 >= 2%, 2 >= 4%, 3 >= 10%, 4 >= 20%. */
const heatLevel = (rate: number): number => (rate >= 0.2 ? 4 : rate >= 0.1 ? 3 : rate >= 0.04 ? 2 : rate >= 0.02 ? 1 : 0);
const pct = (rate: number): string => `${(rate * 100).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;

/** Scanned collections with products, highest share of failing products first (ties: more failing products first). */
export function worstCollections(rows: readonly DashboardCollection[], limit = MAX_CELLS): Cell[] {
  return rows
    .filter((c) => c.scanned && (c.products ?? 0) > 0)
    .map((c) => {
      const products = c.products ?? 0;
      const fail = c.fail ?? 0;
      return {
        handle: c.handle,
        title: c.title,
        fail,
        products,
        rate: fail / products,
      };
    })
    .sort((a, b) => b.rate - a.rate || b.fail - a.fail || a.title.localeCompare(b.title))
    .slice(0, limit);
}

/** "Xem N collection đang bán": the link that used to sit alone at the end of the page (existing copy). */
function AllCollectionsLink({ onSite }: { onSite: number }) {
  const t = useTranslations('dashboard.heatmap');
  return (
    <Link href="/collections" className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }))}>
      <Library aria-hidden="true" />
      {t('allCollections', { n: onSite, shown: formatInteger(onSite) })}
    </Link>
  );
}

/**
 * "Collection nhiều lỗi nhất" (mock heatmap): one cell per collection, coloured by the share of products with a FAIL row;
 * each cell opens that collection filtered to Lỗi (`?status=FAIL`, existing filter). With no scanned collection the block
 * is not drawn and only the collections link stays (no new empty-state copy).
 */
export function CollectionHeatmap({ collections, onSite }: { collections: readonly DashboardCollection[]; onSite: number }) {
  const t = useTranslations('dashboard.heatmap');
  const cells = worstCollections(collections);
  if (!cells.length) {
    return (
      <div className="dash-enter dash-i-4">
        <AllCollectionsLink onSite={onSite} />
      </div>
    );
  }
  return (
    <Panel id="collection-heatmap" title={t('title')} actions={<AllCollectionsLink onSite={onSite} />} className="dash-enter dash-i-4">
      {/* pt-0.5 = the 2px hover lift (.dash-lift): a lifted first-row cell stays inside the list box, nothing can clip its top. */}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-2.5 pt-0.5">
        {cells.map((c, i) => (
          <li key={c.handle} className="min-w-0">
            <Link
              href={`/collections/${encodeURIComponent(c.handle)}?status=FAIL`}
              title={c.title}
              data-heat={heatLevel(c.rate)}
              className="dash-heat-cell dash-lift flex min-w-0 flex-col rounded-2xl p-3 text-foreground"
              style={{ '--t': i } as CSSProperties}
            >
              <span className="truncate text-xs text-muted-foreground">{c.title}</span>
              <strong className="num mt-1.5 text-xl font-bold">{pct(c.rate)}</strong>
              <span className="num truncate text-xs text-muted-foreground">
                {t('cellCount', { fail: formatInteger(c.fail), products: formatInteger(c.products) })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>0%</span>
        <i className="dash-heat-scale h-1.5 max-w-56 flex-1 rounded-full" />
        <span>{t('scale')}</span>
      </div>
    </Panel>
  );
}
