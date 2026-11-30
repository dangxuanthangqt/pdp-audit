'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { buildQuery, hrefWithQuery, parseFilters, type FilterField, type FilterValues } from './url-filters';

export interface UrlFilters {
  values: FilterValues;
  /** Merge a patch into the URL (empty string clears a key). Uses replace so typing does not flood history. */
  setFilters: (patch: FilterValues) => void;
  clear: () => void;
}

export function useUrlFilters(fields: readonly FilterField[]): UrlFilters {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const values = useMemo(() => parseFilters(new URLSearchParams(queryString), fields), [queryString, fields]);

  const setFilters = useCallback(
    (patch: FilterValues) => {
      const query = buildQuery(new URLSearchParams(queryString), patch);
      router.replace(hrefWithQuery(pathname, query), { scroll: false });
    },
    [queryString, pathname, router],
  );

  const clear = useCallback(() => {
    setFilters(Object.fromEntries(fields.map((f) => [f.key, ''])));
  }, [fields, setFilters]);

  return { values, setFilters, clear };
}
