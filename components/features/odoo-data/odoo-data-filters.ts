import type { SearchParamsInput } from '@/components/features/listing/listing-filters';
import { casefold } from '@/lib/py-compat/casefold';
import type { OdooRow } from './load-odoo-data';

export interface OdooDataFilters {
  q: string;
  config: string;
  activeOnly: boolean;
}

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? '')).trim();

export function parseOdooDataFilters(sp: SearchParamsInput): OdooDataFilters {
  return { q: first(sp.q), config: first(sp.config), activeOnly: first(sp.active) === '1' };
}

/** Search matches SKU or product name, ignoring case. The filters live in the URL, so the page filters the rows. */
export function filterOdooRows(rows: readonly OdooRow[], f: OdooDataFilters): OdooRow[] {
  const q = casefold(f.q);
  return rows.filter(
    (r) =>
      (!f.activeOnly || r.active_online) &&
      (!f.config || r.configuration === f.config) &&
      (!q || casefold(`${r.sku} ${r.name ?? ''}`).includes(q)),
  );
}

/** The distinct product configurations of the rows, sorted, for the filter list. */
export const odooConfigurations = (rows: readonly OdooRow[]): string[] =>
  [...new Set(rows.map((r) => r.configuration).filter((c): c is string => Boolean(c)))].sort((a, b) => a.localeCompare(b));
