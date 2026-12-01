'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import type { FilterField } from '@/lib/ui/url-filters';

export function CollectionsToolbar() {
  const t = useTranslations('collections.filters');
  const fields = useMemo<FilterField[]>(
    () => [
      { key: 'q', label: t('search'), type: 'search', placeholder: t('searchPlaceholder') },
      { key: 'scanned', label: t('scannedOnly'), type: 'toggle' },
      { key: 'all', label: t('showAll'), type: 'toggle' },
    ],
    [t],
  );
  return <FilterBar fields={fields} />;
}
