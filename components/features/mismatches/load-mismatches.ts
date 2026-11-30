import { getDbHandle } from '@/lib/db/client';
import { mismatches } from '@/lib/views/mismatches';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import type { MismatchGroup } from '@/lib/views/types';

/**
 * The four groups of /mismatches: only on the live grid, only in Shopify, on the site but not in Odoo, duplicate titles.
 * SKUs that exist only in Odoo are NOT listed (decision of the plan).
 */
export async function loadMismatches(): Promise<Loaded<MismatchGroup[]>> {
  return guarded(() => ok(mismatches(getDbHandle().db)));
}

export const GROUP_KINDS = ['grid_only', 'shopify_only', 'not_in_odoo', 'duplicate_title'] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/** `?group=` value: one of the four kinds, anything else means all groups. */
export const parseGroup = (value: string | string[] | undefined): GroupKind | null => {
  const v = Array.isArray(value) ? value[0] : value;
  return GROUP_KINDS.find((k) => k === v) ?? null;
};
