// Automatic re-open of Done products whose content changed (Python `signoff.reopen_changed`): the scan passes the
// fresh product rows; a Done product whose typed snapshot no longer has the stored fingerprint gets `reopened_at`
// and the field-level diff. One transaction for the whole batch, like Python's `with conn:`.

import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { signoffs } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';
import type { CheckProduct } from '@/lib/domain/product';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { diff } from './diff';
import { fingerprint } from './fingerprint';
import { productKey } from './product-key';
import { typedSnapshotOf } from './product-snapshot';
import { parseStoredSnapshot, type Snapshot } from './snapshot';

/** Python `json.loads(r["snapshot"] or "{}")`; a text JSON cannot read (Python NaN) compares as empty. */
function storedSnapshot(text: string | null): Snapshot {
  try {
    return parseStoredSnapshot(text);
  } catch {
    return { site: {}, odoo: {} };
  }
}

/** `reopen_changed(conn, products)` → [(key, changes)] of the products it re-opened. */
export function reopenChanged(h: DbHandle, products: readonly CheckProduct[]): [string, string[]][] {
  const reopened: [string, string[]][] = [];
  h.db.transaction((tx) => {
    for (const p of products) {
      const key = productKey(p);
      const active = and(eq(signoffs.sku, key), isNotNull(signoffs.doneAt), isNull(signoffs.reopenedAt));
      const row = tx.select({ hash: signoffs.fingerprintHash, snapshot: signoffs.snapshot }).from(signoffs).where(active).get();
      if (!row) continue;
      const snap = typedSnapshotOf(tx, p);
      if (fingerprint(snap) === row.hash) continue;
      const changes = diff(storedSnapshot(row.snapshot), snap);
      const list = changes.length ? changes : ['content changed'];
      tx.update(signoffs).set({ reopenedAt: nowIso(), reopenDiff: pyJsonDumps(list, { ensureAscii: false }) }).where(eq(signoffs.sku, key)).run();
      reopened.push([key, list]);
    }
  }, { behavior: 'immediate' }); // read-then-write: take the write lock at BEGIN (no SQLITE_BUSY_SNAPSHOT)
  return reopened;
}

/** One product: the changes when it was Done and changed (now re-opened), else null. */
export function reopenIfChanged(h: DbHandle, product: CheckProduct): string[] | null {
  return reopenChanged(h, [product])[0]?.[1] ?? null;
}
