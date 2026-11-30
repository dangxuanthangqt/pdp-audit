'use client';

import { FilterBar } from '@/components/data-table/filter-bar';
import { ToggleFilter } from '@/components/features/shared/toggle-filter';
import type { FilterField } from '@/lib/ui/url-filters';

const FIELDS: FilterField[] = [{ key: 'q', label: 'Tìm theo tên hoặc handle', type: 'search', placeholder: 'Tên hoặc handle' }];

export function CollectionsToolbar() {
  return (
    <div className="flex flex-col gap-1">
      <FilterBar fields={FIELDS} />
      <div className="flex flex-wrap gap-x-6">
        <ToggleFilter param="scanned" label="Chỉ collection đã quét" />
        <ToggleFilter param="all" label="Hiện tất cả collection đã publish" />
      </div>
    </div>
  );
}
