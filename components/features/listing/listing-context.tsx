'use client';

import { createContext, useContext } from 'react';
import type { ReviewStatus } from '@/lib/checks/model';
import type { ProductRow, ProductView } from '@/lib/views/types';

/** What the user changed since the page was rendered; replaced by the server data on the next refresh. */
export interface RowOverride {
  review_status?: ReviewStatus | '';
  note?: string;
  rule_wrong?: boolean;
  /** The user re-reviewed, so "result changed since review" no longer applies. */
  acknowledged?: boolean;
}

export interface ListingActions {
  override: (handle: string, item: string) => RowOverride | undefined;
  setReview: (product: ProductView, row: ProductRow, status: ReviewStatus | null) => Promise<void>;
  setNote: (product: ProductView, row: ProductRow, text: string) => Promise<void>;
  /** Product page only: flag that the rule itself is wrong ('Quy tắc sai'). */
  toggleRuleWrong: (product: ProductView, row: ProductRow, wrong: boolean) => Promise<void>;
  markDone: (product: ProductView) => Promise<void>;
  undoDone: (product: ProductView) => Promise<void>;
  saveDoneNote: (product: ProductView, text: string) => Promise<void>;
  doneDraft: (handle: string) => string;
  setDoneDraft: (handle: string, text: string) => void;
  toggleExpanded: (handle: string) => void;
  openImage: (product: ProductView, index: number) => void;
}

const ListingContext = createContext<ListingActions | null>(null);
export const ListingProvider = ListingContext.Provider;

export function useListing(): ListingActions {
  const ctx = useContext(ListingContext);
  if (!ctx) throw new Error('useListing must be used inside <ListingTable>');
  return ctx;
}

/** The row as the user currently sees it: server data with the user's unsaved-to-refresh edits applied. */
export function effectiveRow(row: ProductRow, override: RowOverride | undefined): ProductRow {
  if (!override) return row;
  return {
    ...row,
    review_status: override.review_status ?? row.review_status,
    note: override.note ?? row.note,
    rule_wrong: override.rule_wrong ?? row.rule_wrong,
    changed_since_review: override.acknowledged ? false : row.changed_since_review,
    fixed_but_failing: override.review_status !== undefined && override.review_status !== 'FIXED' ? false : row.fixed_but_failing,
  };
}
