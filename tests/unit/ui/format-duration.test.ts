import { describe, expect, it } from 'vitest';
import { formatDuration } from '@/components/features/shared/format';

describe('formatDuration', () => {
  it('reads as seconds, minutes and seconds, or hours and minutes', () => {
    expect([0, 45, 60, 1234, 3600, 3900, 7322].map(formatDuration)).toEqual([
      '0 giây', '45 giây', '1 phút', '20 phút 34 giây', '1 giờ', '1 giờ 5 phút', '2 giờ 2 phút',
    ]);
  });

  it('rounds fractions and clamps a negative clock skew to zero', () => {
    expect(formatDuration(59.6)).toBe('1 phút');
    expect(formatDuration(-3)).toBe('0 giây');
  });
});
