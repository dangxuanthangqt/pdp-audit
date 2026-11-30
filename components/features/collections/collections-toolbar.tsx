'use client';

import { FilterBar } from '@/components/data-table/filter-bar';
import type { FilterField } from '@/lib/ui/url-filters';

const FIELDS: FilterField[] = [
  { key: 'q', label: 'Tìm theo tên hoặc handle', type: 'search', placeholder: 'Tên hoặc handle' },
  { key: 'scanned', label: 'Chỉ collection đã quét', type: 'toggle' },
  { key: 'all', label: 'Hiện tất cả collection đã publish', type: 'toggle' },
];

export function CollectionsToolbar() {
  return <FilterBar fields={FIELDS} />;
}
