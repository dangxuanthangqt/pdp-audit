// An Odoo product record as the Python loader builds it (`fetch/odoo.py` XlsxOdooSource.load): one key per logical
// field of config/odoo_columns.yaml (except the two bundle component columns), plus `components` gathered from the
// continuation rows. Values are cleaned like Python `_clean`: stripped str or null, integral floats as ints,
// dates as ISO text. Keys stay snake_case: this object is stored as `odoo_products.data`, hashed in Done
// fingerprints and compared with the Python golden data.

import type { PythonTypes } from '@/lib/py-compat/py-types';

export type OdooScalar = string | number | boolean | null;

export interface OdooComponent {
  sku: string;
  /** int, float or None in Python: see the record's python types (`components[i].qty`). */
  qty: number | null;
}

/** Logical field names of config/odoo_columns.yaml that become record keys. */
export const ODOO_RECORD_FIELDS = [
  'record_id', 'sku', 'product_type', 'category', 'product_configuration', 'shopify_sync', 'shopify_status',
  'sales_channels', 'front_end_name', 'retail_price', 'compare_at_price', 'original_msrp', 'launch_date',
  'description_html', 'tags', 'occasion', 'recipient', 'unit_count', 'is_licensed', 'license_name', 'license_brand',
  'license_property_old', 'license_characters',
] as const;
/** Columns read from continuation rows into `components`. */
export const ODOO_COMPONENT_FIELDS = ['bundle_component_sku', 'bundle_component_qty'] as const;

export interface OdooProduct {
  record_id?: OdooScalar;
  sku?: string | null;
  /** Finer than the configuration, e.g. "Removable Plushpop Card", "Design Sentiment". */
  product_type?: string | null;
  category?: string | null;
  /** x_taxonomy_product_line = the "Product Configuration" every rule is keyed by. */
  product_configuration?: string | null;
  shopify_sync?: OdooScalar;
  shopify_status?: string | null;
  sales_channels?: string | null;
  front_end_name?: string | null;
  retail_price?: number | null;
  compare_at_price?: number | null;
  original_msrp?: number | null;
  launch_date?: string | null;
  description_html?: string | null;
  tags?: string | null;
  occasion?: string | null;
  recipient?: string | null;
  /** lp_unit_sku: pack size (sentiment sets = 2). */
  unit_count?: number | null;
  /** lp_licensed_product: NOT used for pricing (also ticked for royalty partnerships). */
  is_licensed?: boolean | null;
  /** x_taxonomy_license: the authoritative license flag + name. */
  license_name?: string | null;
  license_brand?: string | null;
  license_property_old?: string | null;
  license_characters?: string | null;
  components?: OdooComponent[];
  /** Python keeps any other mapped key; so does the port. */
  [extra: string]: unknown;
}

/** Values that mean "not set" in Odoo text fields (Python `odoo_fields.NOT_SET_VALUES`, plus None). */
export const NOT_SET_VALUES: ReadonlySet<string> = new Set(['', 'Not Applicable', 'Not Set', 'False', 'None', '-']);

/** What an OdooSource returns (Python `OdooSnapshot`). TS-only structure, so camelCase. */
export interface OdooSnapshot {
  /** By SKU, in file order. */
  products: Map<string, OdooProduct>;
  /** File name (or API description). */
  source: string;
  /** ISO timestamp of the file / pull, as Python `describe()` gives it (local naive, seconds). */
  sourceDate: string;
  warnings: string[];
  /** Python int/float of every numeric field per SKU (stored as odoo_products.data_types). */
  pythonTypes?: Map<string, PythonTypes>;
}

/** Python `OdooSource` protocol: `describe()` must not load the file (it decides whether a reload is needed). */
export interface OdooSource {
  /** [source name, source date]. */
  describe(): readonly [name: string, date: string];
  load(): Promise<OdooSnapshot>;
}
