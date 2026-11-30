import type { Metadata } from 'next';
import { Fira_Code, Fira_Sans, Montserrat } from 'next/font/google';
import type { ReactNode } from 'react';
import { rateLimitBanner } from '@/components/features/sources/rate-limit-banner';
import { AppShell } from '@/components/shell/app-shell';
import { ToastProvider } from '@/components/ui/toast';
import './globals.css';

// Self-hosted by next/font at build time. Montserrat + Fira Sans carry the Vietnamese subset (UI labels are Vietnamese).
const montserrat = Montserrat({ subsets: ['latin', 'vietnamese'], variable: '--font-montserrat', display: 'swap' });
const firaSans = Fira_Sans({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600'], variable: '--font-fira-sans', display: 'swap' });
const firaCode = Fira_Code({ subsets: ['latin'], variable: '--font-fira-code', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'PDP Audit', template: '%s · PDP Audit' },
  description: 'Kiểm tra trang sản phẩm lovepop.com so với dữ liệu Odoo.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={`${montserrat.variable} ${firaSans.variable} ${firaCode.variable}`}>
      <body>
        <ToastProvider>
          <AppShell banners={await rateLimitBanner()}>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
