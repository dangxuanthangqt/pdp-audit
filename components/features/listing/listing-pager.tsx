import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import { hrefWithQuery } from '@/lib/ui/url-filters';

interface ListingPagerProps {
  basePath: string;
  /** Query without `page`. */
  query: string;
  page: number;
  pages: number;
}

export function ListingPager({ basePath, query, page, pages }: ListingPagerProps) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams(query);
    if (p > 1) q.set('page', String(p));
    return hrefWithQuery(basePath, q.toString());
  };
  const link = cn(buttonVariants({ variant: 'secondary', size: 'sm' }));
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-center gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} className={link}>
          <ChevronLeft aria-hidden="true" />
          Trang trước
        </Link>
      ) : null}
      <p className="text-sm font-semibold text-foreground">
        Trang {page} / {pages}
      </p>
      {page < pages ? (
        <Link href={href(page + 1)} className={link}>
          Trang sau
          <ChevronRight aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
