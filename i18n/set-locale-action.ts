'use server';

import { cookies } from 'next/headers';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, localeToStore } from './locale-config';

/**
 * Server action of the VI/EN switch: stores the locale cookie; Next then re-renders the route in that language.
 * An unknown value is ignored (no throw, no cookie). Takes no URL and never redirects.
 */
export async function setLocaleAction(input: FormData | string): Promise<void> {
  const locale = localeToStore(input);
  if (!locale) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: '/', sameSite: 'lax', httpOnly: true, maxAge: LOCALE_COOKIE_MAX_AGE });
}
