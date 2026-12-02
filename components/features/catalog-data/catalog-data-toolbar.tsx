'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import type { FilterField } from '@/lib/ui/url-filters';

export function CatalogDataToolbar({ types }: { types: readonly string[] }) {
  const t = useTranslations('sources.catalogData.filters');
  const fields = useMemo<FilterField[]>(
    () => [
      { key: 'q', label: t('search'), type: 'search', placeholder: t('searchPlaceholder') },
      { key: 'type', label: t('type'), type: 'select', searchable: true, options: types.map((c) => ({ value: c, label: c })) },
      { key: 'available', label: t('availableOnly'), type: 'toggle' },
    ],
    [t, types],
  );
  return <FilterBar fields={fields} />;
}
