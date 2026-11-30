'use client';

import { useMemo } from 'react';
import { ToggleFilter } from '@/components/features/shared/toggle-filter';
import { FilterBar } from '@/components/data-table/filter-bar';
import { AREAS, ITEMS } from '@/lib/domain/check-items';
import { REVIEW_STATUSES, STATUSES } from '@/lib/checks/model';
import { REVIEW_META } from '@/lib/ui/review-meta';
import { STATUS_META } from '@/lib/ui/status-meta';
import type { FilterField } from '@/lib/ui/url-filters';

interface ListingFilterBarProps {
  configs: readonly string[];
  /** The Part B "season gap" check and the Season area exist only on season pages. */
  seasonPage: boolean;
  /** The listing has products only on the live grid or only in Shopify, so the Listing filter means something. */
  hasListingSplit: boolean;
}

/** Filters of the collection and season listings, kept in the URL (FilterBar for select/search, ToggleFilter for the booleans). */
export function ListingFilterBar({ configs, seasonPage, hasListingSplit }: ListingFilterBarProps) {
  const fields = useMemo<FilterField[]>(() => {
    const list: FilterField[] = [
      { key: 'area', label: 'Nhóm check', type: 'select', options: Object.entries(AREAS).filter(([k]) => seasonPage || k !== 'season').map(([value, label]) => ({ value, label })) },
      { key: 'item', label: 'Check', type: 'select', options: ITEMS.filter(([, , area]) => seasonPage || area !== 'season').map(([value, label]) => ({ value, label })) },
      { key: 'status', label: 'Kết quả', type: 'select', options: STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label })) },
      {
        key: 'review',
        label: 'Review',
        type: 'select',
        options: [{ value: 'blank', label: 'Chưa review (có vấn đề)' }, ...REVIEW_STATUSES.map((s) => ({ value: s, label: REVIEW_META[s].label }))],
      },
      { key: 'config', label: 'Configuration', type: 'select', options: configs.map((c) => ({ value: c, label: c })) },
    ];
    if (hasListingSplit) {
      list.push({
        key: 'listing',
        label: 'Nguồn danh sách',
        type: 'select',
        options: [{ value: 'grid_only', label: 'Chỉ có trên trang live' }, { value: 'shopify_only', label: 'Có trong Shopify, không có trên trang live' }],
      });
    }
    list.push({ key: 'q', label: 'Tìm theo SKU hoặc tên', type: 'search', placeholder: 'SKU hoặc tên sản phẩm' });
    return list;
  }, [configs, seasonPage, hasListingSplit]);

  return (
    <div className="flex flex-col gap-2">
      <FilterBar fields={fields} />
      <div className="flex flex-wrap gap-x-6">
        <ToggleFilter param="issues" label="Chỉ sản phẩm có vấn đề" />
        <ToggleFilter param="show_done" label="Hiện sản phẩm đã Done" />
      </div>
    </div>
  );
}
