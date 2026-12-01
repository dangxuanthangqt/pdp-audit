// Locales of the UI (docs/i18n.md). No locale routing: URLs stay the same, the choice lives in one cookie.
export const LOCALES = ['vi', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'vi';
export const LOCALE_COOKIE = 'NEXT_LOCALE';
/** One year, in seconds. */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Cookie value → locale. Missing or unknown (case counts: 'EN' is unknown) → Vietnamese; Accept-Language is ignored. */
export function resolveLocale(cookieValue: string | undefined): Locale {
  return isLocale(cookieValue) ? cookieValue : DEFAULT_LOCALE;
}

/** The value a "set locale" request may write, or null when it must be ignored. Accepts a FormData (field `locale`) or a string. */
export function localeToStore(input: FormData | string | null | undefined): Locale | null {
  const value = input instanceof FormData ? input.get('locale') : input;
  return isLocale(value) ? value : null;
}
