// @vitest-environment jsdom
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { ScanAge } from '@/components/status/scan-age';
import { renderUi, seriousViolations } from './helpers';

describe('ScanAge', () => {
  const now = new Date('2026-12-02T12:00:00');

  it('shows a fresh scan as its age, with the exact time on hover', () => {
    const { container } = renderUi(h(ScanAge, { timestamp: '2026-12-02T10:00:00', now }));
    expect(container.textContent).toBe('2 giờ trước');
    expect(container.querySelector('time')?.getAttribute('title')).toBe('2026-12-02 10:00');
    expect(container.querySelector('[data-stale]')).toBeNull();
  });

  it('flags a scan older than 24 hours with the word "cũ", not colour alone', async () => {
    const { container } = renderUi(h(ScanAge, { timestamp: '2026-11-29T12:00:00', now }));
    expect(container.textContent).toBe('3 ngày trước · cũ');
    expect(container.querySelector('[data-stale]')).not.toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('says "Chưa kiểm tra" for a missing or empty timestamp', () => {
    expect(renderUi(h(ScanAge, { timestamp: '', now })).container.textContent).toBe('Chưa kiểm tra');
    expect(renderUi(h(ScanAge, { timestamp: null, now })).container.textContent).toBe('Chưa kiểm tra');
  });
});
