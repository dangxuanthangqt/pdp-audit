// Someone acknowledges new Odoo values: a developer with `npm run odoo:ack-values` (scripts/ack-odoo-values-cli.ts,
// `ack_source: developer`) or a person in the app (POST /api/odoo-values/ack, `ack_source: app`). One UPDATE of the rows
// still `new`; the note goes in its own column `ack_note`. The Odoo load never undoes it: its upsert does not touch
// status or the acknowledgement columns (lib/db/schema/odoo-known-values.ts).

import { and, eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { odooKnownValues, type OdooAckSource } from '@/lib/db/schema/odoo-known-values';
import { trackedFieldOrder, type TrackedOdooField } from './tracked-odoo-fields';

export type AckTarget = { field: TrackedOdooField; value: string } | { allNew: true };

export interface AckBy {
  /** nowIso() of the acknowledgement. */
  at: string;
  /** Who: `developer` for the CLI, the name of the person for the app. */
  by: string;
  /** Where it came from (default `developer`). */
  source?: OdooAckSource;
  /** Why (optional): cleaned by cleanAckNote, stored in `ack_note`. */
  note?: string;
}

/** Longest note kept with an acknowledgement. */
export const ACK_NOTE_MAX = 200;

/** A note on one line (control characters and newlines collapsed), cut at 200; '' when nothing is left. */
export function cleanAckNote(note: string | undefined): string {
  return (note ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, ACK_NOTE_MAX).trim();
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
    .set({ status: 'acknowledged', acknowledgedAt: ack.at, acknowledgedBy: ack.by, ackSource: ack.source ?? 'developer', ackNote: cleanAckNote(ack.note) || null })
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
