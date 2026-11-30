import type { DashboardCollection } from '@/lib/views/types';
import type { SearchParamsInput } from '@/components/features/listing/listing-filters';

export interface CollectionFilters {
  q: string;
  scannedOnly: boolean;
  showAll: boolean;
}

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? '')).trim();

export function parseCollectionFilters(sp: SearchParamsInput): CollectionFilters {
  return { q: first(sp.q), scannedOnly: first(sp.scanned) === '1', showAll: first(sp.all) === '1' };
}

/** Search matches title or handle, case-insensitively, like the Python box. Filters live in the URL, so the page filters the rows. */
export function filterCollections(rows: readonly DashboardCollection[], f: CollectionFilters): DashboardCollection[] {
  const q = f.q.toLowerCase();
  return rows.filter((c) => (!f.scannedOnly || c.scanned) && (!q || `${c.title} ${c.handle}`.toLowerCase().includes(q)));
}
