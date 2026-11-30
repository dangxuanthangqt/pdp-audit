import type { ReactNode } from 'react';
import { PathBreadcrumbs } from './breadcrumbs';
import { NavSidebar } from './nav-sidebar';

interface AppShellProps {
  children: ReactNode;
  /** Page-wide notices (e.g. <Banner variant="warning" title="lovepop.com đang chặn (429)" />), rendered above the content. */
  banners?: ReactNode;
}

/** Skip link + navigation + banner region + main landmark. Same placement on every page. */
export function AppShell({ children, banners }: AppShellProps) {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only rounded-button bg-primary px-4 py-2 font-heading font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Bỏ qua điều hướng, tới nội dung chính
      </a>
      <div className="min-h-dvh lg:flex">
        <NavSidebar />
        <div className="min-w-0 flex-1">
          {banners ? <div className="flex flex-col gap-2 px-4 pt-4 sm:px-6">{banners}</div> : null}
          <main id="main-content" tabIndex={-1} className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 outline-none sm:px-6">
            <PathBreadcrumbs />
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
