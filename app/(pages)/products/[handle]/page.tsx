import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ImageCheckSlot } from '@/components/features/product-detail/image-check-slot';
import { loadProduct } from '@/components/features/product-detail/load-product';
import { ProductGallery } from '@/components/features/product-detail/product-gallery';
import { ProductHistory } from '@/components/features/product-detail/product-history';
import { ProductWorkArea } from '@/components/features/product-detail/product-work-area';
import { SiteVsOdoo } from '@/components/features/product-detail/product-facts';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { Banner } from '@/components/shell/banner';
import { PageHeader } from '@/components/shell/page-header';
import { detailCrumbs } from '@/lib/ui/nav-items';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).handle };
}

export default async function ProductPage({ params }: Props) {
  const { handle } = await params;
  const loaded = await loadProduct(handle);
  if (loaded.state !== 'ok') return <><PageHeader title={handle} /><LoadProblem problem={loaded} /></>;

  const product = loaded.data;
  const tSection = await getTranslations('shell.sections');
  const fixedStillFailing = product.rows.filter((r) => r.fixed_but_failing);
  return (
    <>
      <PageHeader
        title={product.title}
        crumbs={detailCrumbs({ label: tSection('products'), href: '/collections' }, product.title, (key) => tSection(key))}
        description={`SKU ${product.sku || '–'} · ${product.configuration || '–'} · ${product.license || '–'}`}
        actions={
          <a href={product.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold">
            Mở trang trên lovepop.com
            <ExternalLink aria-hidden="true" className="size-4" />
            <span className="sr-only">(tab mới)</span>
          </a>
        }
      />
      {product.collections.length ? (
        <p className="-mt-2 text-sm text-pretty text-muted-foreground">
          Nằm trong collection:{' '}
          {product.collections.map((c, i) => (
            <span key={c.handle}>
              {i > 0 ? ', ' : ''}
              <Link href={`/collections/${encodeURIComponent(c.handle)}`} className="text-foreground underline underline-offset-2 hover:decoration-2">{c.title}</Link>
            </span>
          ))}
        </p>
      ) : null}
      {product.reopened ? (
        <Banner variant="warning" title={`Đã đổi từ khi Done ngày ${product.reopened.done_at?.slice(0, 10) ?? ''}`}>
          <span lang="en">{product.reopened.reopen_diff.join('; ')}</span>
        </Banner>
      ) : null}
      {fixedStillFailing.length ? (
        <Banner variant="warning" title="Có dòng đã đánh dấu Đã sửa nhưng lần check mới vẫn lỗi">
          <span lang="en">{fixedStillFailing.map((r) => r.label).join(', ')}</span>
        </Banner>
      ) : null}
      {/* Work first (record-detail.md): Done and the checks, then the image verdicts; images and raw data after. */}
      <ProductWorkArea product={product} />
      <ImageCheckSlot product={product} />
      <Panel title="Ảnh" id="product-images">
        <ProductGallery title={product.title} images={product.images} thumbs={product.thumbs} />
      </Panel>
      <SiteVsOdoo product={product} />
      <ProductHistory rows={product.rows} />
    </>
  );
}
