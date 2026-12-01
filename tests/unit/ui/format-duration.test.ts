import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { durationParts } from '@/components/features/shared/format';
import en from '@/messages/en/index.ts';
import messages from '@/messages/vi/index.ts';

const t = createTranslator({ locale: 'vi', messages, namespace: 'sources.duration' });
/** The run time as the job history shows it in Vietnamese (durationParts + sources.duration). */
const formatDuration = (seconds: number): string => {
  const { unit, values } = durationParts(seconds);
  return t(unit, values);
};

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

describe('formatDuration in English (plural branches)', () => {
  const tEn = createTranslator({ locale: 'en', messages: en, namespace: 'sources.duration' });
  const formatEn = (seconds: number): string => {
    const { unit, values } = durationParts(seconds);
    return tEn(unit, values);
  };

  it('says "1 minute" but "2 minutes"', () => {
    expect([1, 2, 60, 61, 3600, 3660, 7322].map(formatEn)).toEqual([
      '1 second', '2 seconds', '1 minute', '1 minute 1 second', '1 hour', '1 hour 1 minute', '2 hours 2 minutes',
    ]);
  });
});
