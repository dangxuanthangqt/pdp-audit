// @vitest-environment jsdom
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { MagnitudeCount } from '@/components/features/shared/magnitude-count';
import { renderUi, seriousViolations } from './helpers';

const barWidth = (c: HTMLElement) => (c.querySelector('[aria-hidden="true"] > span') as HTMLElement).style.width;

describe('MagnitudeCount', () => {
  it('shows the number as text and sizes a decorative bar against the column maximum', async () => {
    const { container } = renderUi(h(MagnitudeCount, { value: 1200, max: 4800 }));
    expect(container.textContent).toBe('1,200');
    expect(barWidth(container)).toBe('25%');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('is safe when every count is zero', () => {
    expect(barWidth(renderUi(h(MagnitudeCount, { value: 0, max: 0 })).container)).toBe('0%');
  });
});
