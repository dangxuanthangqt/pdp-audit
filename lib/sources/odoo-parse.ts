// Odoo product.template export rows -> products by SKU (Python `XlsxOdooSource.load`, the row loop).
// A row with an `id` opens a new product; a row without one is a continuation row that carries one more bundle
// component (`virtual_bundle_ids/x_default_code` + `x_product_uom_qty`). Duplicate SKUs keep the first row.

import type { OdooComponent, OdooProduct } from '@/lib/domain/odoo-product';
import { pyStr } from '@/lib/py-compat/py-repr';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { cleanCell } from './odoo-clean';
import type { OdooCell } from './odoo-clean';
import { OdooColumnError } from './odoo-source';

const COMPONENT_KEYS = ['bundle_component_sku', 'bundle_component_qty'];

export interface ParsedOdooRows {
  /** By SKU, in file order. */
  products: Map<string, OdooProduct>;
  warnings: string[];
}

/** Header cell as Python reads it: `str(h).strip()`, empty when blank. */
const headerName = (h: OdooCell): string => (h === null ? '' : pyStrip(pyStr(h)));

/** Column index of every logical field; throws OdooColumnError naming each missing column (stop and ask Vi). */
export function mapColumns(header: OdooCell[], columns: Record<string, string>, fileName: string): Record<string, number> {
  const names = header.map(headerName);
  const missing = Object.entries(columns).filter(([, col]) => !names.includes(col));
  if (missing.length) {
    throw new OdooColumnError(
      `Odoo export is missing mapped column(s): ${missing.map(([key, col]) => `${col} (for ${key})`).join(', ')}` +
        `. File: ${fileName}. Check the Odoo columns on the Rules page (Shared settings, /rules/shared#shared-odoo-columns).`,
    );
  }
  return Object.fromEntries(Object.entries(columns).map(([key, col]) => [key, names.indexOf(col)]));
}

export function parseOdooRows(
  rows: Iterable<OdooCell[]>,
  columns: Record<string, string>,
  fileName: string,
): ParsedOdooRows {
  const products = new Map<string, OdooProduct>();
  const warnings: string[] = [];
  let ix: Record<string, number> | null = null;
  let current: OdooProduct | null = null;
  for (const row of rows) {
    if (ix === null) {
      ix = mapColumns(row, columns, fileName);
      continue;
    }
    if (row.every((c) => c === null)) continue;
    const at = (key: string) => cleanCell(row[ix![key]!]);
    if (at('record_id') !== null) {
      const fields = Object.keys(ix).filter((k) => !COMPONENT_KEYS.includes(k));
      current = { ...Object.fromEntries(fields.map((k) => [k, at(k)])), components: [] };
      const sku = current.sku;
      if (sku === null || sku === undefined) warnings.push(`Product without SKU skipped: id=${pyStr(current.record_id)}`);
      else if (products.has(pyStr(sku))) warnings.push(`Duplicate SKU ${pyStr(sku)}: kept the first row`);
      else products.set(pyStr(sku), current);
    } else if (current === null) {
      continue;
    }
    const component = at('bundle_component_sku');
    if (component !== null) {
      const qty = at('bundle_component_qty');
      // Python keeps whatever the cell holds; the real exports hold numbers or nothing
      current!.components!.push({ sku: pyStr(component), qty: qty as OdooComponent['qty'] });
    }
  }
  if (ix === null) throw new OdooColumnError(`Odoo export has no rows (no header). File: ${fileName}.`);
  return { products, warnings };
}
