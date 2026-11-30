// @vitest-environment jsdom
// W2 page payload: the 36 px product thumbnails are plain <img> of the Shopify CDN rendition (`thumbs`, ?width=240), not
// next/image with a srcset of every device width (~3 KB of HTML per thumbnail).
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ListingTable } from '@/components/features/listing/listing-table';
import { goldenProducts } from './fixtures';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport();

describe('listing thumbnails', () => {
  it('render the thumb URL itself, with no srcset', () => {
    const products = goldenProducts(2).map((p) => ({ ...p, thumbs: p.images.map((u) => `${u}?width=240`) }));
    const view = renderPageUi(h(ListingTable, { products, showDone: false, label: 'Sản phẩm' }));
    const imgs = [...view.container.querySelectorAll('button img')];
    expect(imgs.length).toBeGreaterThan(0);
    for (const img of imgs) {
      expect(img.getAttribute('srcset')).toBeNull();
      expect(img.getAttribute('src')).toMatch(/\?width=240$/);
    }
  });
});
