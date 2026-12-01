'use client';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { REVIEW_STATUSES, STATUSES } from '@/lib/checks/model';
import type { FilterField } from '@/lib/ui/url-filters';
import { DemoCard } from './design-system-section';

// The real FilterBar with the listing's own fields and labels (components/features/listing/listing-filter-bar.tsx).
// Choices are written to this page's URL only; nothing is filtered here.

const FIELDS: FilterField[] = [
  { key: 'q', label: 'Tìm theo SKU hoặc tên', type: 'search', placeholder: 'SKU hoặc tên sản phẩm' },
  { key: 'issues', label: 'Chỉ sản phẩm có vấn đề', type: 'toggle' },
  { key: 'show_done', label: 'Hiện sản phẩm đã Done', type: 'toggle' },
];

export function FilterBarDemo() {
  const t = useTranslations('common');
  const fields: FilterField[] = [
    { key: 'status', label: 'Kết quả', type: 'select', options: STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) },
    { key: 'review', label: 'Review', type: 'select', options: REVIEW_STATUSES.map((s) => ({ value: s, label: t(`review.${s}`) })) },
    ...FIELDS,
  ];
  return (
    <DemoCard title="Bộ lọc trên bảng: select, ô tìm, ô bật tắt; chọn xong hiện Xóa bộ lọc">
      <Suspense fallback={<Skeleton className="h-11" />}>
        <FilterBar fields={fields} />
      </Suspense>
    </DemoCard>
  );
}
