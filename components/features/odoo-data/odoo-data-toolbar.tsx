'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import type { FilterField } from '@/lib/ui/url-filters';

export function OdooDataToolbar({ configurations }: { configurations: readonly string[] }) {
  const t = useTranslations('sources.odooData.filters');
  const fields = useMemo<FilterField[]>(
    () => [
      { key: 'q', label: t('search'), type: 'search', placeholder: t('searchPlaceholder') },
      { key: 'config', label: t('config'), type: 'select', searchable: true, options: configurations.map((c) => ({ value: c, label: c })) },
      { key: 'active', label: t('activeOnly'), type: 'toggle' },
    ],
    [t, configurations],
  );
  return <FilterBar fields={fields} />;
}
