import { describe, expect, it } from 'vitest';
import { filterOptions, normalizeForSearch } from '@/lib/ui/search-normalize';

describe('normalizeForSearch', () => {
  it('ignores case and Vietnamese accents', () => {
    expect(normalizeForSearch('Giáng Sinh')).toBe('giang sinh');
    expect(normalizeForSearch('GIANG SINH')).toBe('giang sinh');
  });

  it('folds đ / Đ to d', () => {
    expect(normalizeForSearch('Đà Lạt')).toBe('da lat');
    expect(normalizeForSearch('ĐÀ')).toBe('da');
  });

  it('gives the same result for composed (NFC) and decomposed (NFD) input', () => {
    const nfc = 'Giáng sinh'.normalize('NFC');
    const nfd = 'Giáng sinh'.normalize('NFD');
    expect(nfc).not.toBe(nfd);
    expect(normalizeForSearch(nfc)).toBe(normalizeForSearch(nfd));
  });
});

describe('filterOptions', () => {
  const options = [
    { value: 'a', label: 'Giáng sinh 2026' },
    { value: 'b', label: 'Tết Nguyên Đán' },
    { value: 'c', label: 'Valentine' },
    { value: 'd', label: 'Giáng sinh 2025' },
  ];

  it('returns every option for an empty or blank query', () => {
    expect(filterOptions(options, '')).toBe(options);
    expect(filterOptions(options, '   ')).toBe(options);
  });

  it('matches without case or accents and keeps the source order', () => {
    expect(filterOptions(options, 'giang SINH').map((o) => o.value)).toEqual(['a', 'd']);
    expect(filterOptions(options, 'nguyen dan').map((o) => o.value)).toEqual(['b']);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterOptions(options, 'zzz')).toEqual([]);
  });
});
