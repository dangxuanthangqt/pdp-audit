// @vitest-environment jsdom
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { renderUi } from './helpers';

describe('ProgressBar', () => {
  it('writes done/total with the thousands separator, like every other count in a table (V6 row 14)', () => {
    const { container } = renderUi(h(ProgressBar, { done: 1240, total: 2500, label: 'Tiến độ Done' }));
    expect(container.querySelector('.num')?.textContent).toBe('1,240/2,500');
    expect(container.querySelector('[role="progressbar"]')?.getAttribute('aria-valuetext')).toContain('1,240');
  });
});
