'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { breadcrumbsForPath, type Crumb } from '@/lib/ui/nav-items';

/** Hierarchy trail for deep pages (collection > product). The last crumb is the current page. */
export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-foreground-muted">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${i}-${item.label}`} className="flex min-w-0 items-center gap-1">
              {i > 0 ? <ChevronRight aria-hidden="true" className="size-4 shrink-0" /> : null}
              {item.href && !last ? (
                <Link href={item.href} className="inline-flex min-h-6 items-center rounded-control hover:underline">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="wrap-anywhere font-semibold text-foreground">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Breadcrumbs derived from the current URL. Hidden on the root page, where the trail is just the page title. */
export function PathBreadcrumbs() {
  const items = breadcrumbsForPath(usePathname());
  return items.length > 1 ? <Breadcrumbs items={items} /> : null;
}
