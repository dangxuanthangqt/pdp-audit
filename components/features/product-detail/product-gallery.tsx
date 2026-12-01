'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ImageLightbox } from '@/components/media/image-lightbox';

/** All product images; each opens the full-size viewer. Fixed thumbnail size, so the page does not jump while images load. */
export function ProductGallery({ title, images, thumbs }: { title: string; images: readonly string[]; thumbs: readonly string[] }) {
  const t = useTranslations('productDetail.gallery');
  const [index, setIndex] = useState<number | null>(null);
  if (!images.length) return <p className="text-sm text-foreground-muted">{t('none')}</p>;
  const lightbox = images.map((src, i) => ({ src, alt: t('imageAlt', { title, index: String(i + 1) }) }));
  return (
    <>
      {/* Every image stays; a fluid grid of ~80px tiles (four across at 375px) instead of fixed 96px squares. */}
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(5rem,1fr))]" aria-label={t('listLabel', { title })}>
        {images.map((src, i) => (
          <li key={src}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t('view', { index: String(i + 1), total: String(images.length) })}
              className="group relative block aspect-square w-full overflow-hidden rounded-control border border-border"
            >
              <Image src={thumbs[i] ?? src} alt="" fill sizes="96px" className="object-cover" />
              {/* Hover darkens the picture; the border stays (button.md: hover changes the fill, not the outline). */}
              <span aria-hidden="true" className="absolute inset-0 bg-foreground/0 transition-colors group-hover:bg-foreground/8 motion-reduce:transition-none" />
            </button>
          </li>
        ))}
      </ul>
      <ImageLightbox images={lightbox} index={index} onIndexChange={setIndex} />
    </>
  );
}
