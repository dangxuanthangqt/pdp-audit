import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { GlobalJobStrip } from './global-job-strip';
import { NavSidebar } from './nav-sidebar';
import { OpenCollectionBar } from './open-collection-bar';

interface AppShellProps {
  children: ReactNode;
  /** Page-wide notices (e.g. the 429 banner), rendered above the content. A banner component that renders nothing leaves no gap. */
  banners?: ReactNode;
}

/**
 * Skip link + navigation + top bar (open a collection) + running-jobs strip + banner region + main landmark. Same placement on every page.
 * Mint sương frame (DESIGN.md): from lg the sidebar card floats 20 px from the edges and the column sits next to it; the
 * column is capped at 1600 px and stays left-aligned (layouts/app/shell.md: content hugs the sidebar on wide screens).
 */
export function AppShell({ children, banners }: AppShellProps) {
  const t = useTranslations('shell');
  return (
    <>
      <a
        href="#main-content"
        className="sr-only rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        {t('skipLink')}
      </a>
      <div className="min-h-dvh lg:flex lg:items-start lg:gap-5 lg:p-5">
        <NavSidebar />
        <div className="flex max-w-[1600px] min-w-0 flex-1 flex-col gap-5 px-4 py-5 sm:px-6 lg:p-0">
          <div className="flex justify-end">
            <OpenCollectionBar />
          </div>
          {/* The job strip sits above the banners and draws nothing while no job is unfinished. */}
          <GlobalJobStrip />
          {/* Banner region + main share one wrapper: the region stays main's previous sibling (tests rely on that order). */}
          <div className="flex flex-col gap-5">
            {banners ? <div className="flex flex-col gap-2 empty:hidden">{banners}</div> : null}
            <main id="main-content" tabIndex={-1} className="flex flex-col gap-4 outline-none">
              {children}
            </main>
          </div>
        </div>
      </div>
    </>
  );
}
