'use client';

import { Suspense } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { REVIEW_STATUSES, STATUSES } from '@/lib/checks/model';
import { REVIEW_META } from '@/lib/ui/review-meta';
import { STATUS_META } from '@/lib/ui/status-meta';
import type { FilterField } from '@/lib/ui/url-filters';
import { DemoCard } from './design-system-section';

// The real FilterBar with the listing's own fields and labels (components/features/listing/listing-filter-bar.tsx).
// Choices are written to this page's URL only; nothing is filtered here.

const FIELDS: FilterField[] = [
  { key: 'status', label: 'Kết quả', type: 'select', options: STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label })) },
  { key: 'review', label: 'Review', type: 'select', options: REVIEW_STATUSES.map((s) => ({ value: s, label: REVIEW_META[s].label })) },
  { key: 'q', label: 'Tìm theo SKU hoặc tên', type: 'search', placeholder: 'SKU hoặc tên sản phẩm' },
  { key: 'issues', label: 'Chỉ sản phẩm có vấn đề', type: 'toggle' },
  { key: 'show_done', label: 'Hiện sản phẩm đã Done', type: 'toggle' },
];

export function FilterBarDemo() {
  return (
    <DemoCard title="Bộ lọc trên bảng: select, ô tìm, ô bật tắt; chọn xong hiện Xóa bộ lọc">
      <Suspense fallback={<Skeleton className="h-11" />}>
        <FilterBar fields={FIELDS} />
      </Suspense>
    </DemoCard>
  );
}
