import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { formatTimestamp } from '@/components/features/shared/format';
import { Banner } from '@/components/shell/banner';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { CollectionView } from '@/lib/views/types';

const NUM = 'num font-medium text-foreground tabular-nums';
/** Softer underline than the browser default: thin, offset, darker on hover. */
const SOFT_LINK = 'underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground';
const num = (chunks: ReactNode) => <span className={NUM}>{chunks}</span>;
const count = (n: number) => ({ n, shown: formatInteger(n) });

/** Counts, live link (one muted line, numbers in tabular figures) and where the product list came from (live grid vs Shopify), as the Python header showed it. */
export function CollectionSummary({ view, children }: { view: CollectionView; children?: ReactNode }) {
  const t = useTranslations('collectionDetail.summary');
  return (
    <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
      <p>
        <span className="block sm:inline">
          <a href={view.url} target="_blank" rel="noopener noreferrer" className={cn('inline-flex min-h-6 items-center gap-1 align-middle text-foreground', SOFT_LINK)}>
            {t('liveLink')}
            <ExternalLink aria-hidden="true" className="size-3.5" />
            <span className="sr-only">{t('newTab')}</span>
          </a>
          <Dot />
          <span>{t.rich('products', { ...count(view.total), num })}</span>
          <Dot />
          <span>{t.rich('withIssues', { shown: formatInteger(view.with_issues), num })}</span>
          <Dot />
          <span>{t.rich('done', { shown: formatInteger(view.done), num })}</span>
        </span>
        <Dot className="hidden sm:inline" />
        <span className="block sm:inline">{view.last_scanned_at ? t('lastScanned', { at: formatTimestamp(view.last_scanned_at) }) : t('neverScanned')}</span>
      </p>
      {view.scanned ? <ListSource view={view} /> : null}
      {children}
    </div>
  );
}

/** Separator between meta pieces; hidden from screen readers (the pieces are read as a list of phrases). */
function Dot({ className }: { className?: string }) {
  return (
    <span className={cn('px-1', className)}>
      {' '}
      <span aria-hidden="true">·</span>{' '}
    </span>
  );
}

function ListSource({ view }: { view: CollectionView }) {
  const t = useTranslations('collectionDetail.summary');
  const base = `/collections/${encodeURIComponent(view.handle)}`;
  if (view.grid_count !== null) {
    return (
      <p>
        {t.rich('gridSource', {
          gridN: view.grid_count,
          grid: formatInteger(view.grid_count),
          constructorId: view.constructor_id ?? '–',
          shopifyN: view.shopify_count ?? 0,
          shopify: formatInteger(view.shopify_count ?? 0),
          num: (chunks) => <span className="num">{chunks}</span>,
        })}
        {view.grid_only ? (
          <>
            {' · '}
            <Link href={`${base}?listing=grid_only`} className={SOFT_LINK}>{t('gridOnly', count(view.grid_only))}</Link>
          </>
        ) : null}
        {view.shopify_only ? (
          <>
            {' · '}
            <Link href={`${base}?listing=shopify_only`} className={SOFT_LINK}>{t('shopifyOnly', count(view.shopify_only))}</Link>
          </>
        ) : null}
      </p>
    );
  }
  if (view.grid_error) return <Banner variant="warning" title={t('gridError')}><span lang="en">{view.grid_error}</span></Banner>;
  if (view.shopify_count !== null) return <p>{t('shopifySource')}</p>;
  return <p>{t('beforeGrid')}</p>;
}
