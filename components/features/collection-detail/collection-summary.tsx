import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatTimestamp } from '@/components/features/shared/format';
import { Banner } from '@/components/shell/banner';
import { cn } from '@/lib/ui/cn';
import type { CollectionView } from '@/lib/views/types';

const NUM = 'num font-medium text-foreground tabular-nums';
/** Softer underline than the browser default: thin, offset, darker on hover. */
const SOFT_LINK = 'underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground';

/** Counts, live link (one muted line, numbers in tabular figures) and where the product list came from (live grid vs Shopify), as the Python header showed it. */
export function CollectionSummary({ view, children }: { view: CollectionView; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
      <p>
        <span className="block sm:inline">
          <a href={view.url} target="_blank" rel="noopener noreferrer" className={cn('inline-flex min-h-6 items-center gap-1 align-middle text-foreground', SOFT_LINK)}>
            Collection trên lovepop.com
            <ExternalLink aria-hidden="true" className="size-3.5" />
            <span className="sr-only">(tab mới)</span>
          </a>
          <Dot />
          <span><span className={NUM}>{view.total}</span> sản phẩm</span>
          <Dot />
          <span><span className={NUM}>{view.with_issues}</span> có vấn đề</span>
          <Dot />
          <span><span className={NUM}>{view.done}</span> đã Done</span>
        </span>
        <Dot className="hidden sm:inline" />
        <span className="block sm:inline">{view.last_scanned_at ? `quét lần cuối ${formatTimestamp(view.last_scanned_at)}` : 'chưa quét'}</span>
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
  const base = `/collections/${encodeURIComponent(view.handle)}`;
  if (view.grid_count !== null) {
    return (
      <p>
        Danh sách sản phẩm = trang collection live ({view.grid_count} sản phẩm, từ Constructor <span className="num">{view.constructor_id ?? '–'}</span>) · Shopify: {view.shopify_count ?? 0} sản phẩm
        {view.grid_only ? (
          <>
            {' · '}
            <Link href={`${base}?listing=grid_only`} className={SOFT_LINK}>{view.grid_only} chỉ có trên trang live</Link>
          </>
        ) : null}
        {view.shopify_only ? (
          <>
            {' · '}
            <Link href={`${base}?listing=shopify_only`} className={SOFT_LINK}>{view.shopify_only} có trong Shopify nhưng không có trên trang live</Link>
          </>
        ) : null}
      </p>
    );
  }
  if (view.grid_error) return <Banner variant="warning" title="Không đọc được lưới sản phẩm live"><span lang="en">{view.grid_error}</span></Banner>;
  if (view.shopify_count !== null) return <p>Danh sách sản phẩm = collection Shopify (trang này không có lưới Constructor).</p>;
  return <p>Quét từ trước khi có bước so với trang live: quét lại để đối chiếu với những gì trang collection live đang hiện.</p>;
}
