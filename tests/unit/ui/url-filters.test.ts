import { describe, expect, it } from 'vitest';
import { buildQuery, hrefWithQuery, parseFilters, type FilterField } from '@/lib/ui/url-filters';

const fields: FilterField[] = [
  { key: 'q', label: 'Tìm', type: 'search' },
  { key: 'status', label: 'Trạng thái', type: 'select', options: [{ value: 'PASS', label: 'Đạt' }] },
];

describe('url-filters', () => {
  it('parses declared fields only and validates select options', () => {
    const p = new URLSearchParams('q=abc&status=PASS&other=1');
    expect(parseFilters(p, fields)).toEqual({ q: 'abc', status: 'PASS' });
    expect(parseFilters(new URLSearchParams('status=NOPE&q='), fields)).toEqual({});
  });

  it('buildQuery sets, removes, resets page and keeps unrelated keys', () => {
    const cur = new URLSearchParams('q=old&sort=name&page=2');
    expect(buildQuery(cur, { q: 'new', status: 'PASS' })).toBe('q=new&sort=name&status=PASS');
    expect(buildQuery(cur, { q: '' })).toBe('sort=name');
  });

  it('round-trips values that need URL encoding', () => {
    const query = buildQuery(new URLSearchParams(), { q: 'a&b = ñ/đ' });
    expect(parseFilters(new URLSearchParams(query), fields)).toEqual({ q: 'a&b = ñ/đ' });
  });

  it('hrefWithQuery omits the ? for an empty query', () => {
    expect(hrefWithQuery('/x', '')).toBe('/x');
    expect(hrefWithQuery('/x', 'a=1')).toBe('/x?a=1');
  });
});
