// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { JobDetailLine } from '@/components/jobs/job-detail-line';
import { renderUi } from './helpers';

const DETAIL = JSON.stringify({
  v: 1, handle: 'woodland-pack', sku: 'VB2', title: 'Woodland Pack', source: 'cache', outcome: 'flash_sale',
  done: 1240, errors: 2, flash_sale: 5, not_in_odoo: 1,
});

const lines = (container: HTMLElement) => [...container.querySelectorAll('p')];

describe('JobDetailLine', () => {
  it('shows a scan detail on two lines: product · SKU · name · source · result, then counters and speed', () => {
    const { container } = renderUi(h(JobDetailLine, { message: DETAIL, speed: 61.6 }));
    expect(lines(container).map((p) => p.textContent)).toEqual([
      'woodland-pack · VB2 · Woodland Pack · bản đã lưu · đang Flash Sale',
      'Xong 1,240 · Lỗi 2 · Flash Sale 5 · Không có trong Odoo 1 · 62 sản phẩm/phút',
    ]);
  });

  it('leaves out what the detail does not carry (no SKU, name, source) and the speed that is not known yet', () => {
    const message = JSON.stringify({ v: 1, handle: 'a', outcome: 'ok', done: 1, errors: 0, flash_sale: 0, not_in_odoo: 0 });
    const { container } = renderUi(h(JobDetailLine, { message }));
    expect(lines(container).map((p) => p.textContent)).toEqual(['a', 'Xong 1 · Lỗi 0 · Flash Sale 0 · Không có trong Odoo 0']);
  });

  it.each([
    ['a plain message', 'Collection list 2/5: xmas', 'Collection list 2/5: xmas'],
    ['a broken JSON', '{"v":1,"handle":', '{"v":1,"handle":'],
    ['an unknown version', JSON.stringify({ v: 2, handle: 'a' }), JSON.stringify({ v: 2, handle: 'a' })],
  ])('shows %s as text on the first line only', (_label, message, text) => {
    const { container } = renderUi(h(JobDetailLine, { message, speed: 30 }));
    expect(lines(container).map((p) => p.textContent)).toEqual([text, '']);
  });

  it('renders an empty area of the same size for no message', () => {
    const { container } = renderUi(h(JobDetailLine, { message: null }));
    expect(lines(container).map((p) => p.textContent)).toEqual(['', '']);
  });

  it.each([['a scan detail', DETAIL], ['a plain message', 'x'.repeat(300)], ['no message', null]])(
    'cannot wrap or resize for %s: fixed min height, every line truncated, tabular figures on the counters',
    (_label, message) => {
      const { container } = renderUi(h(JobDetailLine, { message }));
      expect(container.firstElementChild!.className).toContain('min-h-10');
      const [first, second] = lines(container);
      expect(first!.className).toContain('truncate');
      expect(second!.className).toContain('truncate');
      expect(second!.className).toContain('tabular-nums');
      expect(container.querySelector('.wrap-anywhere, .whitespace-normal')).toBeNull();
    },
  );

  it('keeps the full text of a long line in its title for hover', () => {
    const handle = 'a-very-long-handle-'.repeat(10);
    renderUi(h(JobDetailLine, { message: JSON.stringify({ v: 1, handle, outcome: 'ok', done: 1, errors: 0, flash_sale: 0, not_in_odoo: 0 }) }));
    expect(screen.getByTitle(handle)).toBeTruthy();
  });
});
