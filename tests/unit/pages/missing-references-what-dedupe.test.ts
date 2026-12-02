// Row 22: the "Đang thiếu" cell of the Dashboard shows each piece once ("Assorted Pack · Assorted Pack · … non-license ·
// non-license" came from several parts of one result that carry the same word). Display only: the grouping stays as it was.
import { describe, expect, it } from 'vitest';
import { dedupeMissingWhat } from '@/components/features/dashboard/missing-references-panel';

describe('dedupeMissingWhat', () => {
  it('keeps each piece between " · " once, in first-seen order', () => {
    expect(dedupeMissingWhat('Assorted Pack · Assorted Pack · 12-pack · non-license · non-license')).toBe('Assorted Pack · 12-pack · non-license');
  });

  it('does not tell upper and lower case apart (the first spelling stays)', () => {
    expect(dedupeMissingWhat('License · license · LICENSE')).toBe('License');
    expect(dedupeMissingWhat('Non-license · non-license')).toBe('Non-license');
  });

  it('leaves a text without repeats, a single piece, a reason with no separator and an empty text as they are', () => {
    expect(dedupeMissingWhat('Plushpop Card · wreath · 3-pack')).toBe('Plushpop Card · wreath · 3-pack');
    expect(dedupeMissingWhat('Plushpop Card')).toBe('Plushpop Card');
    expect(dedupeMissingWhat('No reference price for Plushpop Card')).toBe('No reference price for Plushpop Card');
    expect(dedupeMissingWhat('')).toBe('');
  });

  it('trims the pieces and drops empty ones', () => {
    expect(dedupeMissingWhat('A ·  · A  · B')).toBe('A · B');
  });
});
