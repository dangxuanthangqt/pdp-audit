// Vitest setup file (vitest.config.ts `setupFiles`): every test renders with the real catalogs, Vietnamese by default.
// `next-intl/server` only runs under the `react-server` condition and the client hooks need a provider; Vitest has
// neither, so both entry points are replaced by next-intl's own translator/formatter over messages/ (docs/i18n.md § Tests).
// - Client: `NextIntlClientProvider locale="en" messages={en}` really switches the hooks below it (a React context).
// - Server: `getTranslations({ locale: 'en', namespace })` reads English; without `locale` it is Vietnamese.
// - Translators are cached (stable across renders, like the real hooks) and throw on a missing key or argument.
import { vi } from 'vitest';
import en from '@/messages/en/index.ts';
import messagesVi from '@/messages/vi/index.ts';

type Catalog = typeof messagesVi;
const CATALOGS: Record<'vi' | 'en', Catalog> = { vi: messagesVi, en };
/** Fixed in tests so formatted dates do not depend on the machine. */
const TIME_ZONE = 'Asia/Ho_Chi_Minh';

async function translatorFactory() {
  const { createTranslator, createFormatter } = await vi.importActual<typeof import('next-intl')>('next-intl');
  const translators = new WeakMap<Catalog, Map<string, unknown>>();
  const formatters = new Map<string, unknown>();
  const throwError = (error: Error): never => {
    throw error;
  };
  return {
    translator(locale: string, messages: Catalog, namespace?: string) {
      const byKey = translators.get(messages) ?? new Map<string, unknown>();
      translators.set(messages, byKey);
      const key = `${locale}|${namespace ?? ''}`;
      if (!byKey.has(key)) {
        const options = { locale, messages, namespace, timeZone: TIME_ZONE, onError: throwError };
        byKey.set(key, createTranslator(options as Parameters<typeof createTranslator>[0]));
      }
      return byKey.get(key);
    },
    formatter(locale: string) {
      if (!formatters.has(locale)) formatters.set(locale, createFormatter({ locale: locale as keyof typeof CATALOGS, timeZone: TIME_ZONE }));
      return formatters.get(locale);
    },
  };
}

const catalogFor = (locale: string): Catalog => (locale === 'en' ? CATALOGS.en : CATALOGS.vi);

vi.mock('next-intl', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next-intl')>();
  const { createContext, createElement, useContext } = await import('react');
  const factory = await translatorFactory();
  const Context = createContext<{ locale: string; messages: Catalog }>({ locale: 'vi', messages: messagesVi });
  const NextIntlClientProvider = ({ locale = 'vi', messages, children }: { locale?: string; messages?: Catalog; children?: unknown }) =>
    createElement(Context.Provider, { value: { locale, messages: messages ?? catalogFor(locale) } }, children as never);
  return {
    ...actual,
    NextIntlClientProvider,
    useLocale: () => useContext(Context).locale,
    useMessages: () => useContext(Context).messages,
    useTimeZone: () => TIME_ZONE,
    useTranslations: (namespace?: string) => {
      const { locale, messages } = useContext(Context);
      return factory.translator(locale, messages, namespace);
    },
    useFormatter: () => factory.formatter(useContext(Context).locale),
  };
});

vi.mock('next-intl/server', async () => {
  const factory = await translatorFactory();
  type Arg = string | { locale?: string; namespace?: string } | undefined;
  const parts = (arg: Arg) => (typeof arg === 'string' ? { locale: 'vi', namespace: arg } : { locale: arg?.locale ?? 'vi', namespace: arg?.namespace });
  return {
    getLocale: async () => 'vi',
    getMessages: async (arg?: { locale?: string }) => catalogFor(arg?.locale ?? 'vi'),
    getTimeZone: async () => TIME_ZONE,
    getTranslations: async (arg?: Arg) => {
      const { locale, namespace } = parts(arg);
      return factory.translator(locale, catalogFor(locale), namespace);
    },
    getFormatter: async (arg?: { locale?: string }) => factory.formatter(arg?.locale ?? 'vi'),
    setRequestLocale: () => {},
    getRequestConfig: (fn: unknown) => fn,
  };
});
