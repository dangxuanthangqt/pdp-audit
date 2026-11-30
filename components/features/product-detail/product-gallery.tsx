'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ImageLightbox } from '@/components/media/image-lightbox';

/** All product images; each opens the full-size viewer. Fixed thumbnail size, so the page does not jump while images load. */
export function ProductGallery({ title, images, thumbs }: { title: string; images: readonly string[]; thumbs: readonly string[] }) {
  const [index, setIndex] = useState<number | null>(null);
  if (!images.length) return <p className="text-sm text-foreground-muted">Sản phẩm chưa có ảnh.</p>;
  const lightbox = images.map((src, i) => ({ src, alt: `${title}, ảnh ${i + 1}` }));
  return (
    <>
      <ul className="flex flex-wrap gap-2" aria-label={`Ảnh của ${title}`}>
        {images.map((src, i) => (
          <li key={src}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Xem ảnh ${i + 1} trên ${images.length}`}
              className="relative block size-24 overflow-hidden rounded-control border border-border hover:border-border-strong"
            >
              <Image src={thumbs[i] ?? src} alt="" width={96} height={96} sizes="96px" className="size-24 object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <ImageLightbox images={lightbox} index={index} onIndexChange={setIndex} />
    </>
  );
}
