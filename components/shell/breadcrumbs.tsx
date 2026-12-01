'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { breadcrumbsForPath, type Crumb } from '@/lib/ui/nav-items';

/**
 * Hierarchy trail for deep pages (collection > product). The last crumb is the current page (aria-current, contract).
 * evon breadcrumb.md: one line, muted text that darkens on hover (no underline, no fill; the global focus ring stays), 32 px
 * high items, long names cut per item at 12rem with the full name in `title`.
 */
export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  const t = useTranslations('shell');
  return (
    <nav aria-label={t('breadcrumb')} className="min-w-0">
      <ol className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${i}-${item.label}`} className="flex min-w-0 items-center gap-2">
              {i > 0 ? <ChevronRight aria-hidden="true" className="size-4 shrink-0" /> : null}
              {item.href && !last ? (
                <Link href={item.href} title={item.label} className="block h-8 max-w-48 min-w-0 truncate leading-8 no-underline transition-colors hover:text-foreground">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} title={item.label} className="block h-8 max-w-48 min-w-0 truncate leading-8 font-medium text-foreground">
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
  const t = useTranslations('shell.sections');
  const items = breadcrumbsForPath(usePathname(), (key) => t(key));
  return items.length > 1 ? <Breadcrumbs items={items} /> : null;
}
