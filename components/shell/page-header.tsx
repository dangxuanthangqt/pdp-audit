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
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold">{title}</h1>
          {description ? <p className="mt-1 max-w-prose text-foreground-body">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
    </>
  );
}
