'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useId, useTransition } from 'react';
import { buildQuery, hrefWithQuery } from '@/lib/ui/url-filters';

interface ToggleFilterProps {
  /** Query key; "1" when on, removed when off. */
  param: string;
  label: string;
}

/**
 * Boolean filter kept in the URL. FilterBar (phase 07) only has search and select fields, so this composes the same
 * URL helpers (`buildQuery` resets `page`, foreign keys survive) for a checkbox. Proposed to phase 07 as a FilterBar field type.
 */
export function ToggleFilter({ param, label }: ToggleFilterProps) {
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const on = searchParams.get(param) === '1';

  function toggle(next: boolean) {
    const query = buildQuery(new URLSearchParams(searchParams.toString()), { [param]: next ? '1' : '' });
    startTransition(() => router.replace(hrefWithQuery(pathname, query), { scroll: false }));
  }

  return (
    <div className="flex min-h-11 items-center gap-2" aria-busy={pending || undefined}>
      <input id={id} type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} className="size-[18px] accent-primary" />
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
      </label>
    </div>
  );
}
