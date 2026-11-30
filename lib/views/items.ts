// Read-model constants and small helpers of Python `views.py`: issue statuses, which rows show the site value, page
// size, membership notes, worst(), and the storefront URLs. ITEMS / labels / areas live in lib/domain/check-items.ts.

import { FAIL, MANUAL, NO_REFERENCE, SEVERITY, SKIPPED, type CheckStatus } from '@/lib/checks/model';
import { D_COVER_INSIDE, N_ODOO, N_PATTERN, type Area } from '@/lib/domain/check-items';
import { baseUrl } from '@/lib/fetch/fetch-config';

export { AREAS, IMAGE_ITEM, ITEM_AREA, ITEM_LABEL, ITEMS, SEASON_ITEM } from '@/lib/domain/check-items';
export { STATUSES } from '@/lib/checks/model';

/** Statuses that count as "has issues". */
export const ISSUE_STATUSES: readonly CheckStatus[] = [FAIL, MANUAL, NO_REFERENCE];
export const isIssueStatus = (s: string): boolean => (ISSUE_STATUSES as readonly string[]).includes(s);

/** Name rows whose site value is shown (the rest of the name rows, and desc rows except Cover/Inside, hide it). */
export const SHOW_SITE_VALUE: ReadonlySet<string> = new Set([N_PATTERN, N_ODOO]);
export const showsSiteValue = (item: string, area: Area): boolean =>
  !((area === 'name' && !SHOW_SITE_VALUE.has(item)) || (area === 'desc' && item !== D_COVER_INSIDE));

/** Products per page of a listing (the new UI virtualizes; paging stays for the URL contract and Excel parity). */
export const PAGE_SIZE = 100;

/** Where a product of a collection comes from (collection_products.source), for the two mismatch kinds. */
export const MEMBERSHIP_NOTES: Readonly<Record<'grid_only' | 'shopify_only', string>> = {
  grid_only: 'Shown on the live collection page (Constructor) but not in the Shopify collection',
  shopify_only: 'In the Shopify collection but not shown on the live collection page (Constructor)',
};
export const membershipNote = (m: string | null | undefined): string | null =>
  m === 'grid_only' || m === 'shopify_only' ? MEMBERSHIP_NOTES[m] : null;

/** `worst(statuses)`: the most severe status present, SKIPPED when none. */
export function worst(statuses: Iterable<string>): CheckStatus {
  const present = new Set(statuses);
  return SEVERITY.find((s) => present.has(s)) ?? SKIPPED;
}

export const pdpUrl = (handle: string): string => `${baseUrl()}/products/${handle}`;
export const collectionUrl = (handle: string): string => `${baseUrl()}/collections/${handle}`;
/** Shopify CDN thumbnail of an image URL. */
export const thumb = (url: string, width = 240): string => `${url}${url.includes('?') ? '&' : '?'}width=${width}`;
