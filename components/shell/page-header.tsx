import type { ReactNode } from 'react';
import type { Crumb } from '@/lib/ui/nav-items';
import { Breadcrumbs, PathBreadcrumbs } from './breadcrumbs';

interface PageHeaderProps {
  /** The page's single h1. */
  title: string;
  description?: string;
  /** Primary actions for the page (keep to one primary Button). */
  actions?: ReactNode;
  /**
   * Breadcrumb trail. Omit it to derive the trail from the URL (the last segment is the raw handle or id); a detail page passes
   * its own to show the name of the thing instead (`[Dashboard, Collections, "Holiday Card Packs"]`). The last crumb has no href.
   */
  crumbs?: readonly Crumb[];
}

/** Breadcrumbs (when the page is below the top level), then the h1 with its description and actions. */
export function PageHeader({ title, description, actions, crumbs }: PageHeaderProps) {
  return (
    <>
      {crumbs ? <Breadcrumbs items={crumbs} /> : <PathBreadcrumbs />}
      {/* Text block grows from 20rem; actions sit at the top right while they fit, else wrap below the title (shell.md). */}
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-[1_1_20rem]">
          <h1 className="text-2xl font-bold text-balance">{title}</h1>
          {description ? <p className="mt-1 max-w-[55ch] text-sm text-pretty text-muted-foreground">{description}</p> : null}
        </div>
        {/* Under sm the actions stack, one full-width button each: two side by side did not fit at 375–400 px and the second
            wrapped alone (V6). From sm they share one row. */}
        {actions ? <div className="grid w-full grid-cols-1 items-start gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">{actions}</div> : null}
      </header>
    </>
  );
}
