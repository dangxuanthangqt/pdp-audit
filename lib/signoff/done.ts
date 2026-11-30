// Product-level "Done" sign-off (Python `signoff.py` done / undo / note / signoff_map). Keyed by product key
// (SKU, else handle), never by collection. A done product is not re-checked until its content changes (reopen.ts).

import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb, DbHandle } from '@/lib/db/client';
import { signoffs } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';
import type { ProductRecord } from '@/lib/domain/product';
import type { Signoff } from '@/lib/views/types';
import { productKey } from './product-key';
import { doneSnapshotOf } from './product-snapshot';

type SignoffRow = typeof signoffs.$inferSelect;
const ChangeList = z.array(z.string());

/** `reopen_diff` column → list (Python `json.loads(...) if ... else []`); a corrupt value is shown, not dropped. */
function changeList(text: string | null): string[] {
  if (!text) return [];
  try {
    const parsed = ChangeList.safeParse(JSON.parse(text));
    if (parsed.success) return parsed.data;
  } catch {
    // fall through: not JSON
  }
  return [`(unreadable change list: ${text.slice(0, 200)})`];
}

export function toSignoff(r: SignoffRow): Signoff {
  return {
    sku: r.sku, done_at: r.doneAt, note: r.note, fingerprint_hash: r.fingerprintHash, snapshot: r.snapshot,
    reopened_at: r.reopenedAt, reopen_diff: changeList(r.reopenDiff), active: r.doneAt !== null && r.reopenedAt === null,
  };
}

/** `signoff_map(conn, keys)`: key -> sign-off (active = done and not re-opened). */
export function signoffMap(h: DbHandle, keys?: readonly string[]): Record<string, Signoff> {
  const q = h.db.select().from(signoffs);
  if (keys && !keys.length) return {};
  const rows = keys ? q.where(inArray(signoffs.sku, [...new Set(keys)])).all() : q.all();
  return Object.fromEntries(rows.map((r) => [r.sku, toSignoff(r)]));
}

/** Keys of the active Done products (Python `done_keys`). */
export function activeDoneKeys(db: Pick<AppDb, 'select'>): Set<string> {
  const rows = db.select({ sku: signoffs.sku }).from(signoffs).where(and(isNotNull(signoffs.doneAt), isNull(signoffs.reopenedAt))).all();
  return new Set(rows.map((r) => r.sku));
}

/** `is_done`: done_at set (non-empty) and not re-opened. */
export function isDone(h: DbHandle, key: string): boolean {
  const r = h.db.select({ doneAt: signoffs.doneAt, reopenedAt: signoffs.reopenedAt }).from(signoffs).where(eq(signoffs.sku, key)).get();
  return Boolean(r && r.doneAt && r.reopenedAt === null);
}

/** `mark_done`: store the typed snapshot and its fingerprint; clears any re-open. */
export function markDone(h: DbHandle, prod: ProductRecord, note?: string | null): void {
  const { hash, text } = doneSnapshotOf(h.db, prod);
  const values = { doneAt: nowIso(), note: note || null, fingerprintHash: hash, snapshot: text, reopenedAt: null, reopenDiff: null };
  h.db.insert(signoffs).values({ sku: productKey(prod), ...values }).onConflictDoUpdate({ target: signoffs.sku, set: values }).run();
}

/** `undo_done`: forget the sign-off. */
export function undoDone(h: DbHandle, key: string): void {
  h.db.delete(signoffs).where(eq(signoffs.sku, key)).run();
}

/** `set_signoff_note`: empty note = NULL. Returns false when there is no sign-off for the key. */
export function setSignoffNote(h: DbHandle, key: string, note: string | null | undefined): boolean {
  return h.db.update(signoffs).set({ note: note || null }).where(eq(signoffs.sku, key)).run().changes > 0;
}
