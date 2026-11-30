// The typed Done snapshot of a stored product: `snapshot(prod)` with the Python types of the price columns and of
// the product's Odoo record (`odoo_products.data_types`). Every fingerprint the app writes or compares goes through
// here, so Done fingerprints stay byte-identical to the Python tool (see snapshot.ts, fingerprint.ts).

import { eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { isPyType, odooProducts } from '@/lib/db/schema/odoo';
import type { CheckProduct } from '@/lib/domain/product';
import type { PythonTypes } from '@/lib/py-compat/py-types';
import { fingerprint, storedSnapshotText } from './fingerprint';
import { snapshot, typeSnapshot, type Snapshot } from './snapshot';

export type DbReader = Pick<AppDb, 'select'>;

/** `odoo_products.data_types` of a SKU ({} when the SKU has no Odoo record). Unknown type names are refused. */
export function odooTypesForSku(db: DbReader, sku: string | null | undefined): PythonTypes {
  if (!sku) return {};
  const row = db.select({ types: odooProducts.dataTypes }).from(odooProducts).where(eq(odooProducts.sku, sku)).get();
  const types = row?.types ?? {};
  for (const [path, t] of Object.entries(types)) {
    if (!isPyType(t)) throw new Error(`odoo_products.data_types of ${sku} has an unknown Python type "${String(t)}" at "${path}"`);
  }
  return types;
}

/** `snapshot(prod)` with Python types (price columns are floats, Odoo numbers typed by data_types). */
export function typedSnapshotOf(db: DbReader, prod: CheckProduct): Snapshot {
  const types = prod.odoo ? odooTypesForSku(db, prod.sku) : {};
  return typeSnapshot(snapshot(prod), types, prod.sku ?? null);
}

/** What a Done stores: the typed snapshot, its fingerprint and its column text. */
export function doneSnapshotOf(db: DbReader, prod: CheckProduct): { snap: Snapshot; hash: string; text: string } {
  const snap = typedSnapshotOf(db, prod);
  return { snap, hash: fingerprint(snap), text: storedSnapshotText(snap) };
}
