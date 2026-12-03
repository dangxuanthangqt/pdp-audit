import { AlertTriangle, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Banner } from '@/components/shell/banner';
import { ScanAge } from '@/components/status/scan-age';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { CollectionView } from '@/lib/views/types';

const NUM = 'num font-medium text-foreground tabular-nums';
/** Softer underline than the browser default: thin, offset, darker on hover. */
const SOFT_LINK = 'underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground';
const num = (chunks: ReactNode) => <span className={NUM}>{chunks}</span>;
const count = (n: number) => ({ n, shown: formatInteger(n) });

/** Counts, live link (one muted line, numbers in tabular figures) and where the product list came from (live grid vs Shopify), as the Python header showed it. */
export function CollectionSummary({ view, now, children }: { view: CollectionView; now: Date; children?: ReactNode }) {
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
        {/* Age in words ("5 minutes ago"); hover shows the exact date and time. Over 24 h old it turns amber with "stale". */}
        <span className="block sm:inline">
          {view.last_scanned_at ? (
            <>
              {t('lastScanned')} <ScanAge timestamp={view.last_scanned_at} now={now} className="align-baseline text-sm" />
            </>
          ) : t('neverScanned')}
        </span>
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

function MismatchChip({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-status-manual-bg px-3 py-1 text-xs font-medium text-status-manual ring-1 ring-foreground/5 ring-inset hover:brightness-95">
      <AlertTriangle aria-hidden="true" className="size-3.5" />
      {label}
    </Link>
  );
}

function ListSource({ view }: { view: CollectionView }) {
  const t = useTranslations('collectionDetail.summary');
  const base = `/collections/${encodeURIComponent(view.handle)}`;
  if (view.grid_count !== null) {
    return (
      <>
        <p>
          {t.rich('gridSource', {
            gridN: view.grid_count,
            grid: formatInteger(view.grid_count),
            constructorId: view.constructor_id ?? '–',
            shopifyN: view.shopify_count ?? 0,
            shopify: formatInteger(view.shopify_count ?? 0),
            num: (chunks) => <span className="num">{chunks}</span>,
          })}
        </p>
        {view.grid_only || view.shopify_only ? (
          // The mismatches are the result of the check: warning chips that open the matching list, not a small underlined link.
          <div className="flex flex-wrap gap-2">
            {view.grid_only ? <MismatchChip href={`${base}?listing=grid_only`} label={t('gridOnly', count(view.grid_only))} /> : null}
            {view.shopify_only ? <MismatchChip href={`${base}?listing=shopify_only`} label={t('shopifyOnly', count(view.shopify_only))} /> : null}
          </div>
        ) : null}
      </>
    );
  }
  if (view.grid_error) return <Banner variant="warning" title={t('gridError')}><span lang="en">{view.grid_error}</span></Banner>;
  if (view.shopify_count !== null) return <p>{t('shopifySource')}</p>;
  return <p>{t('beforeGrid')}</p>;
}
