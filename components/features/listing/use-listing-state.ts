'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { markDone, saveBulkReview, saveReview, saveSignoffNote, undoDone, type RowRef } from '@/components/features/shared/api-client';
import type { ReviewStatus } from '@/lib/checks/model';
import type { ProductRow, ProductView } from '@/lib/views/types';
import type { ListingActions, RowOverride } from './listing-context';

const overrideKey = (handle: string, item: string) => `${handle}\u0000${item}`;
const refOf = (product: ProductView, row: ProductRow): RowRef => ({ key: product.key, handle: product.handle, item: row.item });

/**
 * State the listing keeps on top of the server data: edits not yet visible in a refreshed render, products marked Done
 * (hidden at once unless "show done" is on), expanded pass groups, draft Done notes and the open image. All of it is
 * dropped when the server sends new products (after `router.refresh()`), so the page never drifts from the database.
 * Every mutation resolves only after the API answered; a rejection leaves the state as it was.
 */
export function useListingState(products: readonly ProductView[], showDone: boolean) {
  const router = useRouter();
  const [seen, setSeen] = useState(products);
  const [overrides, setOverrides] = useState<Record<string, RowOverride>>({});
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [doneDrafts, setDoneDrafts] = useState<Record<string, string>>({});
  const [image, setImage] = useState<{ handle: string; index: number } | null>(null);

  if (seen !== products) {
    setSeen(products);
    setOverrides({});
    setHidden(new Set());
  }

  const patch = useCallback((handle: string, item: string, change: RowOverride) => {
    setOverrides((prev) => ({ ...prev, [overrideKey(handle, item)]: { ...prev[overrideKey(handle, item)], ...change } }));
  }, []);

  const actions = useMemo<ListingActions>(
    () => ({
      override: (handle, item) => overrides[overrideKey(handle, item)],
      async setReview(product, row, status) {
        await saveReview(refOf(product, row), { review_status: status ?? '' });
        patch(product.handle, row.item, { review_status: status ?? '', acknowledged: true });
      },
      async setNote(product, row, text) {
        await saveReview(refOf(product, row), { note: text });
        patch(product.handle, row.item, { note: text });
      },
      async toggleRuleWrong(product, row, wrong) {
        await saveReview(refOf(product, row), { rule_wrong: wrong });
        patch(product.handle, row.item, { rule_wrong: wrong });
      },
      async markDone(product) {
        await markDone([product.handle], doneDrafts[product.handle]);
        if (!showDone) setHidden((prev) => new Set(prev).add(product.handle));
        router.refresh();
      },
      async undoDone(product) {
        await undoDone(product.key, product.handle);
        router.refresh();
      },
      async saveDoneNote(product, text) {
        await saveSignoffNote(product.key, text);
      },
      doneDraft: (handle) => doneDrafts[handle] ?? '',
      setDoneDraft: (handle, text) => setDoneDrafts((prev) => ({ ...prev, [handle]: text })),
      toggleExpanded: (handle) =>
        setExpanded((prev) => {
          const next = new Set(prev);
          if (!next.delete(handle)) next.add(handle);
          return next;
        }),
      openImage: (product, index) => setImage({ handle: product.handle, index }),
    }),
    [overrides, doneDrafts, showDone, patch, router],
  );

  /** Bulk review for check rows; marks each edited row so its badge refreshes without waiting for the server. */
  const bulkReview = useCallback(
    async (rows: readonly { product: ProductView; row: ProductRow }[], status: ReviewStatus | '') => {
      await saveBulkReview(rows.map(({ product, row }) => refOf(product, row)), status);
      for (const { product, row } of rows) patch(product.handle, row.item, { review_status: status, acknowledged: true });
    },
    [patch],
  );

  const bulkDone = useCallback(
    async (handles: readonly string[]) => {
      await markDone(handles);
      if (!showDone) setHidden((prev) => new Set([...prev, ...handles]));
      router.refresh();
    },
    [showDone, router],
  );

  return { actions, hidden, expanded, image, setImage, bulkReview, bulkDone };
}
