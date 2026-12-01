// A developer acknowledges new Odoo values (`npm run odoo:ack-values`, scripts/ack-odoo-values-cli.ts): one UPDATE of
// the rows still `new`, `ack_source: developer`. Vi acknowledges on a page in a later plan. The Odoo load never undoes
// it: its upsert does not touch status or the acknowledgement columns (lib/db/schema/odoo-known-values.ts).

import { and, eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { odooKnownValues } from '@/lib/db/schema/odoo-known-values';
import { trackedFieldOrder, type TrackedOdooField } from './tracked-odoo-fields';

export type AckTarget = { field: TrackedOdooField; value: string } | { allNew: true };

export interface AckBy {
  /** nowIso() of the acknowledgement. */
  at: string;
  /** Who, with the note when one is given (ackedBy): the table has no note column. */
  by: string;
}

/** Longest note kept with an acknowledgement. */
export const ACK_NOTE_MAX = 200;

/** `developer`, or `developer — <note>` with the note on one line (control characters and newlines collapsed) and cut at 200. */
export function ackedBy(note: string | undefined, who = 'developer'): string {
  const clean = (note ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, ACK_NOTE_MAX).trim();
  return clean ? `${who} — ${clean}` : who;
}

export interface AcknowledgedValue {
  field: string;
  value: string;
}

/** Acknowledge one value or every value still `new`, in one UPDATE. Returns the values it acknowledged. */
export function acknowledgeOdooValues(h: Pick<DbHandle, 'db'>, target: AckTarget, ack: AckBy): AcknowledgedValue[] {
  const isNew = eq(odooKnownValues.status, 'new');
  const where = 'allNew' in target ? isNew : and(isNew, eq(odooKnownValues.field, target.field), eq(odooKnownValues.value, target.value));
  const done = h.db.update(odooKnownValues)
    .set({ status: 'acknowledged', acknowledgedAt: ack.at, acknowledgedBy: ack.by, ackSource: 'developer' })
    .where(where).returning({ field: odooKnownValues.field, value: odooKnownValues.value }).all();
  // RETURNING has no defined order: field order, then the value.
  return done.sort((a, b) => trackedFieldOrder(a.field) - trackedFieldOrder(b.field) || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
}

/** The status of one value, or null when it was never seen (for the CLI's message). */
export function odooValueStatus(h: Pick<DbHandle, 'db'>, field: TrackedOdooField, value: string): string | null {
  const row = h.db.select({ status: odooKnownValues.status }).from(odooKnownValues)
    .where(and(eq(odooKnownValues.field, field), eq(odooKnownValues.value, value))).get();
  return row?.status ?? null;
}
