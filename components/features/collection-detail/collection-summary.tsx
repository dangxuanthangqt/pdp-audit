import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { formatTimestamp } from '@/components/features/shared/format';
import { Banner } from '@/components/shell/banner';
import type { CollectionView } from '@/lib/views/types';

/** Counts, live link and where the product list came from (live grid vs Shopify), as the Python header showed it. */
export function CollectionSummary({ view }: { view: CollectionView }) {
  return (
    <div className="flex flex-col gap-2 text-sm text-foreground-body">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <a href={view.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
          Collection trên lovepop.com
          <ExternalLink aria-hidden="true" className="size-3.5" />
          <span className="sr-only">(tab mới)</span>
        </a>
        <span>{view.total} sản phẩm</span>
        <span>{view.with_issues} có vấn đề</span>
        <span>{view.done} đã Done</span>
        <span>{view.last_scanned_at ? `quét lần cuối ${formatTimestamp(view.last_scanned_at)}` : 'chưa quét'}</span>
      </p>
      {view.scanned ? <ListSource view={view} /> : null}
    </div>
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
            <Link href={`${base}?listing=grid_only`} className="underline">{view.grid_only} chỉ có trên trang live</Link>
          </>
        ) : null}
        {view.shopify_only ? (
          <>
            {' · '}
            <Link href={`${base}?listing=shopify_only`} className="underline">{view.shopify_only} có trong Shopify nhưng không có trên trang live</Link>
          </>
        ) : null}
      </p>
    );
  }
  if (view.grid_error) return <Banner variant="warning" title="Không đọc được lưới sản phẩm live"><span lang="en">{view.grid_error}</span></Banner>;
  if (view.shopify_count !== null) return <p>Danh sách sản phẩm = collection Shopify (trang này không có lưới Constructor).</p>;
  return <p>Quét từ trước khi có bước so với trang live: quét lại để đối chiếu với những gì trang collection live đang hiện.</p>;
}
