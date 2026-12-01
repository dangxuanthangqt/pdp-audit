import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import { hrefWithQuery } from '@/lib/ui/url-filters';
import { formatInteger } from '@/i18n/format-integer';

interface ListingPagerProps {
  basePath: string;
  /** Query without `page`. */
  query: string;
  page: number;
  pages: number;
}

export function ListingPager({ basePath, query, page, pages }: ListingPagerProps) {
  const t = useTranslations('listing.pager');
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams(query);
    if (p > 1) q.set('page', String(p));
    return hrefWithQuery(basePath, q.toString());
  };
  const link = cn(buttonVariants({ variant: 'ghost', size: 'sm' }));
  return (
    <nav aria-label={t('label')} className="flex flex-wrap items-center justify-end gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} className={link}>
          <ChevronLeft aria-hidden="true" />
          {t('previous')}
        </Link>
      ) : null}
      <p className="px-2 text-sm text-muted-foreground tabular-nums">
        {t('position', { page: formatInteger(page), pages: formatInteger(pages) })}
      </p>
      {page < pages ? (
        <Link href={href(page + 1)} className={link}>
          {t('next')}
          <ChevronRight aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
