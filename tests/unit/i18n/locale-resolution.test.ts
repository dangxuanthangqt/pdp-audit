import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, isLocale, localeToStore, resolveLocale } from '@/i18n/locale-config';

describe('resolveLocale', () => {
  it.each([[undefined], [''], ['fr'], ['EN'], [' en']])('falls back to Vietnamese for %j', (value) => {
    expect(resolveLocale(value)).toBe('vi');
  });

  it('keeps a supported locale', () => {
    expect(resolveLocale('en')).toBe('en');
    expect(resolveLocale('vi')).toBe('vi');
    expect(DEFAULT_LOCALE).toBe('vi');
  });
});

describe('localeToStore (what the VI/EN action may write)', () => {
  const form = (value?: string) => {
    const fd = new FormData();
    if (value !== undefined) fd.set('locale', value);
    return fd;
  };

  it('accepts only vi and en, from a form field or a string', () => {
    expect(localeToStore(form('en'))).toBe('en');
    expect(localeToStore('vi')).toBe('vi');
  });

  it.each([[form('xx')], [form()], ['EN'], [''], [null], [undefined]])('refuses %j (no cookie is written)', (input) => {
    expect(localeToStore(input as FormData | string | null | undefined)).toBeNull();
  });

  it('isLocale rejects non-strings', () => {
    expect(isLocale(1)).toBe(false);
    expect(isLocale({})).toBe(false);
  });
});
