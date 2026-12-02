'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import { AREAS, ITEMS, type Area } from '@/lib/domain/check-items';
import { REVIEW_STATUSES, STATUSES } from '@/lib/checks/model';
import type { FilterField } from '@/lib/ui/url-filters';

interface ListingFilterBarProps {
  configs: readonly string[];
  /** The Part B "season gap" check and the Season area exist only on season pages. */
  seasonPage: boolean;
  /** The listing has products only on the live grid or only in Shopify, so the Listing filter means something. */
  hasListingSplit: boolean;
}

/** Filters of the collection and season listings, kept in the URL (FilterBar: selects, search and the two toggles). */
export function ListingFilterBar({ configs, seasonPage, hasListingSplit }: ListingFilterBarProps) {
  const t = useTranslations('common');
  const tf = useTranslations('listing.filters');
  const tArea = useTranslations('common.checkArea');
  const fields = useMemo<FilterField[]>(() => {
    const list: FilterField[] = [
      { key: 'area', label: tf('area'), type: 'select', options: (Object.keys(AREAS) as Area[]).filter((k) => seasonPage || k !== 'season').map((value) => ({ value, label: tArea(value) })) },
      { key: 'item', label: tf('item'), type: 'select', searchable: true, options: ITEMS.filter(([, , area]) => seasonPage || area !== 'season').map(([value, label]) => ({ value, label })) },
      { key: 'status', label: tf('status'), type: 'select', options: STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) },
      {
        key: 'review',
        label: tf('review'),
        type: 'select',
        options: [{ value: 'blank', label: tf('reviewBlank') }, ...REVIEW_STATUSES.map((s) => ({ value: s, label: t(`review.${s}`) }))],
      },
      { key: 'config', label: tf('config'), type: 'select', searchable: true, options: configs.map((c) => ({ value: c, label: c })) },
    ];
    if (hasListingSplit) {
      list.push({
        key: 'listing',
        label: tf('listing'),
        type: 'select',
        options: [{ value: 'grid_only', label: tf('gridOnly') }, { value: 'shopify_only', label: tf('shopifyOnly') }],
      });
    }
    list.push(
      { key: 'q', label: tf('search'), type: 'search', placeholder: tf('searchPlaceholder') },
      { key: 'issues', label: tf('issues'), type: 'toggle' },
      { key: 'show_done', label: tf('showDone'), type: 'toggle' },
    );
    return list;
  }, [configs, seasonPage, hasListingSplit, t, tf, tArea]);

  return <FilterBar fields={fields} />;
}
