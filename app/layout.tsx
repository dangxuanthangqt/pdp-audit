import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { rateLimitBanner } from '@/components/features/sources/rate-limit-banner';
import { AppShell } from '@/components/shell/app-shell';
import { ToastProvider } from '@/components/ui/toast';
import './globals.css';

// Self-hosted by next/font at build time. Inter (evon:ui-ux default, one family for the whole app) with the Vietnamese subset
// (UI labels are Vietnamese); four weights only (T4). tokens.css reads --font-inter in --app-font.
const inter = Inter({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-inter', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.metadata');
  return { title: { default: 'PDP Audit', template: '%s · PDP Audit' }, description: t('description') };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={inter.variable}>
      <body>
        {/* Inherits locale, messages and time zone from i18n/request.ts. */}
        <NextIntlClientProvider>
          <ToastProvider>
            <AppShell banners={await rateLimitBanner()}>{children}</AppShell>
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
