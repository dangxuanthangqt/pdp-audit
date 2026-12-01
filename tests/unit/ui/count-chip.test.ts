// @vitest-environment jsdom
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { CountChip } from '@/components/status/count-chip';
import { renderUi, seriousViolations } from './helpers';

describe('CountChip', () => {
  it('renders a non-zero problem count as a chip with an icon, so colour is not the only signal', async () => {
    const { container } = renderUi(h(CountChip, { value: 1234, tone: 'fail', label: 'lỗi' }));
    expect(container.textContent).toBe('1,234');
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(container.firstElementChild?.getAttribute('title')).toBe('1,234 lỗi');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('keeps zero and plain counts as muted or plain numbers, and nothing when there is no count yet', () => {
    expect(renderUi(h(CountChip, { value: 0, tone: 'manual', label: 'x' })).container.querySelector('svg')).toBeNull();
    expect(renderUi(h(CountChip, { value: 5, tone: 'plain', label: 'x' })).container.textContent).toBe('5');
    expect(renderUi(h(CountChip, { value: null, tone: 'fail', label: 'x' })).container.textContent).toBe('');
  });
});
