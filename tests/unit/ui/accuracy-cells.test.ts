// @vitest-environment jsdom
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { accuracyTone, AccuracyMeter, CorrectIncorrectSplit } from '@/components/features/image-check/accuracy-cells';
import { renderUi, seriousViolations } from './helpers';

describe('accuracyTone', () => {
  it('grades at the 95 and 80 boundaries (inclusive)', () => {
    expect([100, 95, 94, 80, 79, 0].map(accuracyTone)).toEqual(['good', 'good', 'fair', 'fair', 'poor', 'poor']);
  });
});

describe('AccuracyMeter', () => {
  it('shows the rounded percentage as text, graded by tone, with the bar hidden from screen readers', async () => {
    const { container } = renderUi(h(AccuracyMeter, { correct: 341, judged: 388 }));
    expect(container.textContent).toBe('88%');
    expect(container.querySelector('[data-tone]')?.getAttribute('data-tone')).toBe('fair');
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('CorrectIncorrectSplit', () => {
  it('keeps the correct/incorrect numbers as the readable value', () => {
    expect(renderUi(h(CorrectIncorrectSplit, { correct: 1201, incorrect: 4 })).container.textContent).toBe('1,201/4');
  });

  it('draws only the shares that exist (no red sliver when nothing was wrong)', () => {
    const { container } = renderUi(h(CorrectIncorrectSplit, { correct: 12, incorrect: 0 }));
    expect(container.querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(1);
  });
});
