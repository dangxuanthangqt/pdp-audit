import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { LOCALE_COOKIE, resolveLocale, type Locale } from './locale-config';

// One import per locale (typed, bundler-friendly): only the active catalog is loaded.
const CATALOGS = {
  vi: () => import('../messages/vi/index.ts'),
  en: () => import('../messages/en/index.ts'),
} satisfies Record<Locale, unknown>;

// next-intl request config (plugin in next.config.ts): locale from the cookie, then that locale's catalog only.
// Same time zone as the rest of the app (components/features/settings/load-settings.ts), so dates render alike.
export default getRequestConfig(async () => {
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return {
    locale,
    messages: (await CATALOGS[locale]()).default,
    timeZone: process.env.PDP_TIMEZONE?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
});
