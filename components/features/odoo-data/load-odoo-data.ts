import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { odooProducts } from '@/lib/db/schema/odoo';
import { ODOO_RECORD_FIELDS, type OdooComponent } from '@/lib/domain/odoo-product';
import { getMeta } from '@/lib/scan/meta';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';

/** One line of the list: only the few fields the table shows (read with json_extract, so a long description is never loaded). */
export interface OdooRow {
  sku: string;
  name: string | null;
  configuration: string | null;
  product_type: string | null;
  active_online: boolean;
  retail_price: number | null;
  shopify_status: string | null;
  launch_date: string | null;
}

/** Which file the rows come from (the last load: each load replaces the previous products). */
export interface OdooDataSource {
  name: string | null;
  date: string | null;
  loaded_at: string | null;
  warnings: string[];
}

export interface OdooData {
  source: OdooDataSource;
  rows: OdooRow[];
}

export interface OdooField {
  key: string;
  value: string | number | boolean | null;
}

export interface OdooProductDetail {
  sku: string;
  title: string;
  active_online: boolean;
  fields: OdooField[];
  components: OdooComponent[];
  source: OdooDataSource;
}

function readSource(): OdooDataSource {
  const db = getDb();
  let warnings: string[] = [];
  try {
    const parsed: unknown = JSON.parse(getMeta(db, 'odoo_warnings') ?? '[]');
    if (Array.isArray(parsed)) warnings = parsed.filter((w): w is string => typeof w === 'string');
  } catch {
    // an unreadable warning list is not worth failing the page for
  }
  return { name: getMeta(db, 'odoo_source'), date: getMeta(db, 'odoo_source_date'), loaded_at: getMeta(db, 'odoo_loaded_at'), warnings };
}

const jsonField = <T>(key: string) => sql<T | null>`json_extract(${odooProducts.data}, ${`$.${key}`})`;

/** Every product of the last Odoo load, in file order. */
export async function loadOdooData(): Promise<Loaded<OdooData>> {
  return guarded(() => {
    const rows = getDb()
      .select({
        sku: odooProducts.sku,
        name: jsonField<string>('front_end_name'),
        configuration: odooProducts.configuration,
        product_type: odooProducts.productType,
        active_online: odooProducts.activeOnline,
        retail_price: jsonField<number>('retail_price'),
        shopify_status: jsonField<string>('shopify_status'),
        launch_date: jsonField<string>('launch_date'),
      })
      .from(odooProducts)
      .orderBy(sql`rowid`)
      .all()
      .map((r) => ({ ...r, active_online: Boolean(r.active_online) }));
    return ok({ source: readSource(), rows });
  });
}

const KNOWN_ORDER: ReadonlyMap<string, number> = new Map(ODOO_RECORD_FIELDS.map((k, i) => [k, i]));
const isScalar = (v: unknown): v is OdooField['value'] => v === null || ['string', 'number', 'boolean'].includes(typeof v);

/** All the fields of one product: the mapped columns in column order, then any other key. `components` are listed apart. */
export async function loadOdooProduct(sku: string): Promise<Loaded<OdooProductDetail>> {
  return guarded(() => {
    const row = getDb().select().from(odooProducts).where(eq(odooProducts.sku, sku)).get();
    if (!row) return notFound();
    const { components, ...rest } = row.data as Record<string, unknown> & { components?: OdooComponent[] };
    const fields = Object.entries(rest)
      .map(([key, value]) => ({ key, value: isScalar(value) ? value : JSON.stringify(value) }))
      .sort((a, b) => (KNOWN_ORDER.get(a.key) ?? Infinity) - (KNOWN_ORDER.get(b.key) ?? Infinity));
    const name = rest.front_end_name;
    return ok({
      sku: row.sku,
      title: typeof name === 'string' && name ? name : row.sku,
      active_online: Boolean(row.activeOnline),
      fields,
      components: Array.isArray(components) ? components : [],
      source: readSource(),
    });
  });
}
