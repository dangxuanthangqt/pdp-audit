// @vitest-environment jsdom
// Interaction speed of the product listing: 500 products x 17 check rows.
import { act, fireEvent, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ListingTable } from '@/components/features/listing/listing-table';
import type { ProductView } from '@/lib/views/types';
import { goldenProducts } from './fixtures';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(2000);

const show = (products: ProductView[], showDone = false) => renderPageUi(h(ListingTable, { products, showDone, label: 'Sản phẩm của collection test' }));
/** Best of `runs`: a loaded CI machine slows every run, the fastest one is the cost of the work itself. */
async function bestOf(runs: number, work: () => void): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    await act(async () => work());
    times.push(performance.now() - start);
  }
  return Math.min(...times);
}

describe('ListingTable: speed', () => {
  it('500 products x 17 rows: applying a filter (new rows) and toggling the fold each take under 200 ms', async () => {
    const all = goldenProducts(500);
    expect(all.reduce((n, p) => n + p.rows.length, 0)).toBe(500 * 17);
    window.localStorage.clear();
    const view = show(all);
    const filtered = all.filter((p) => p.worst === 'FAIL');
    expect(filtered.length).toBeGreaterThan(10);
    const label = 'Sản phẩm của collection test';

    let showFiltered = true;
    const filterMs = await bestOf(5, () => {
      view.rerender(h(ToastProvider, null, h(ListingTable, { products: showFiltered ? filtered : all, showDone: false, label })));
      showFiltered = !showFiltered;
    });
    view.rerender(h(ToastProvider, null, h(ListingTable, { products: all, showDone: false, label })));

    const box = screen.getByRole('checkbox', { name: 'Thu gọn các dòng đạt' });
    const foldMs = await bestOf(5, () => fireEvent.click(box));
    console.info(`[perf] 500x17 filter re-render ${filterMs.toFixed(0)} ms, fold toggle ${foldMs.toFixed(0)} ms (jsdom, best of 5)`);
    expect(filterMs).toBeLessThan(200);
    expect(foldMs).toBeLessThan(200);
    expect(document.querySelectorAll('tbody tr[data-row]').length).toBeLessThan(200);
    window.localStorage.clear();
  });

  it('renders only a window of the rows for the full 500 x 17 listing', () => {
    show(goldenProducts(500));
    expect(screen.getByRole('table').getAttribute('aria-rowcount')).toMatch(/^\d{4,}$/);
    expect(document.querySelectorAll('tbody tr[data-row]').length).toBeLessThan(200);
  });
});
