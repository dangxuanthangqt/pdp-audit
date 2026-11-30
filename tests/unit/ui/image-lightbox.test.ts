// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { describe, expect, it, vi } from 'vitest';
import { ImageLightbox, type LightboxImage } from '@/components/media/image-lightbox';
import { loadCheckRows } from './fixture-rows';
import { renderUi, seriousViolations } from './helpers';

// next/image needs the Next runtime (loader + remotePatterns); a plain <img> is enough to test the viewer.
vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }),
}));

// Handles come from the golden fixture; the CDN host is the only one next.config allows.
const handles = [...new Set(loadCheckRows().map((r) => r.handle))].slice(0, 3);
const images: LightboxImage[] = handles.map((handle, i) => ({
  src: `https://cdn.shopify.com/s/files/${handle}-${i}.jpg`,
  alt: `Ảnh ${i + 1} của ${handle}`,
}));

function Harness({ start }: { start: number | null }) {
  const [index, setIndex] = useState<number | null>(start);
  return h('div', null, h('button', { onClick: () => setIndex(0) }, 'Mở ảnh'), h(ImageLightbox, { images, index, onIndexChange: setIndex }));
}

describe('ImageLightbox', () => {
  it('is a labelled modal dialog showing the current image with its alt text', () => {
    renderUi(h(Harness, { start: 0 }));
    expect(screen.getByRole('dialog', { name: 'Xem ảnh' })).toBeTruthy();
    expect(screen.getByRole('img', { name: images[0]!.alt })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe(`1 / ${images.length}`);
  });

  it('navigates with the arrow keys and clamps at both ends', async () => {
    renderUi(h(Harness, { start: 0 }));
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('img', { name: images[1]!.alt })).toBeTruthy();
    await userEvent.keyboard('{End}{ArrowRight}');
    expect(screen.getByRole('img', { name: images[2]!.alt })).toBeTruthy();
    await userEvent.keyboard('{Home}{ArrowLeft}');
    expect(screen.getByRole('img', { name: images[0]!.alt })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ảnh trước' })).toHaveProperty('disabled', true);
  });

  it('navigates with the previous/next buttons', async () => {
    renderUi(h(Harness, { start: 0 }));
    await userEvent.click(screen.getByRole('button', { name: 'Ảnh sau' }));
    expect(screen.getByRole('status').textContent).toBe(`2 / ${images.length}`);
  });

  it('closes with Esc and gives focus back to the trigger', async () => {
    renderUi(h(Harness, { start: null }));
    const trigger = screen.getByRole('button', { name: 'Mở ảnh' });
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes with the close button', async () => {
    renderUi(h(Harness, { start: 1 }));
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('dismissing a toast that is on screen while the lightbox is open leaves it open (M1)', async () => {
    function WithToast() {
      const { toast } = useToast();
      return h('div', null, h('button', { onClick: () => toast({ title: 'Không tải được ảnh', variant: 'error' }) }, 'Gây lỗi'), h(Harness, { start: null }));
    }
    renderUi(h(WithToast));
    await userEvent.click(screen.getByRole('button', { name: 'Gây lỗi' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mở ảnh' }));
    expect(screen.getByRole('dialog', { name: 'Xem ảnh' })).toBeTruthy();
    expect(screen.getByText('Không tải được ảnh')).toBeTruthy();
    await userEvent.setup({ pointerEventsCheck: 0 }).click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    expect(screen.queryByText('Không tải được ảnh')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Xem ảnh' })).toBeTruthy();
  });

  it('has no serious or critical axe violations', async () => {
    renderUi(h(Harness, { start: 0 }));
    expect(await seriousViolations(document.body)).toEqual([]);
  });
});
