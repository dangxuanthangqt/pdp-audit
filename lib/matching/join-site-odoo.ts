// Site ↔ Odoo join (Python `db.odoo_product(conn, sku)` inside `data._product_dict`). The join key is the SKU; a
// product without a SKU matches no Odoo record, so its checks report "Not in Odoo export – cannot check" (MANUAL)
// exactly like Python. Results are still stored under the product's handle (save-results.ts).

import type { OdooProduct } from '@/lib/domain/odoo-product';

/** `odoo_product(conn, sku)`: null for an empty SKU or a SKU that is not in the export. */
export function odooForSku(sku: string | null | undefined, odooBySku: ReadonlyMap<string, OdooProduct>): OdooProduct | null {
  if (!sku) return null;
  return odooBySku.get(sku) ?? null;
}

/** Attach `odoo` to every storefront row, keeping the row order. */
export function joinSiteOdoo<T extends { sku?: string | null }>(
  rows: readonly T[],
  odooBySku: ReadonlyMap<string, OdooProduct>,
): (T & { odoo: OdooProduct | null })[] {
  return rows.map((r) => ({ ...r, odoo: odooForSku(r.sku, odooBySku) }));
}
