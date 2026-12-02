// Acknowledging a new Odoo value from the app (plan 261202-0025 phase 07): `ack_source: app`, the note in its own column
// `ack_note`, only rows still `new`, a second call acknowledges nothing, and an Odoo load running at the same time
// (its upsert) keeps the acknowledgement.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { ODOO_ACK_SOURCES, recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { acknowledgeOdooValues, cleanAckNote, ACK_NOTE_MAX } from '@/lib/odoo-values/acknowledge-odoo-values';
import { openMemoryDb, one } from '../../helpers/memory-db';

const sight = (h: DbHandle, rows: [string, string, number][], source = 'x.xlsx|2026-11-11T10:00:00') =>
  recordOdooValueSightings(h.sqlite, rows.map(([field, value, productCount]) => ({ field, value, productCount })), { at: '2026-12-01T10:00:00', source });
const row = (h: DbHandle, value: string) =>
  one(h, 'SELECT status, ack_source, acknowledged_by, acknowledged_at, ack_note, product_count FROM odoo_known_values WHERE value = ?', value);

describe('acknowledgeOdooValues from the app', () => {
  let h: DbHandle;
  beforeEach(() => void (h = openMemoryDb()));

  it('knows the app as a source', () => {
    expect(ODOO_ACK_SOURCES).toContain('app');
  });

  it('writes source app, who, when and the note in ack_note (not in the "who" column)', () => {
    sight(h, [['license_name', 'Bluey', 3], ['license_name', 'Paw Patrol', 7]]);
    const done = acknowledgeOdooValues(h, { field: 'license_name', value: 'Bluey' }, { at: '2026-12-02T09:00:00', by: 'Vi', source: 'app', note: 'new\n licence,\tpriced like Disney\u0007' });
    expect(done).toEqual([{ field: 'license_name', value: 'Bluey' }]);
    expect(row(h, 'Bluey')).toEqual({ status: 'acknowledged', ack_source: 'app', acknowledged_by: 'Vi', acknowledged_at: '2026-12-02T09:00:00', ack_note: 'new licence, priced like Disney', product_count: 3 });
    expect(row(h, 'Paw Patrol')).toMatchObject({ status: 'new', ack_source: null, ack_note: null });
  });

  it('defaults to the developer source; no note (or a blank one) stores null; a long note is cut at 200', () => {
    sight(h, [['license_name', 'A', 1], ['license_name', 'B', 1], ['license_name', 'C', 1]]);
    acknowledgeOdooValues(h, { field: 'license_name', value: 'A' }, { at: 't', by: 'developer' });
    acknowledgeOdooValues(h, { field: 'license_name', value: 'B' }, { at: 't', by: 'Vi', source: 'app', note: ' \n\t ' });
    acknowledgeOdooValues(h, { field: 'license_name', value: 'C' }, { at: 't', by: 'Vi', source: 'app', note: 'x'.repeat(300) });
    expect(row(h, 'A')).toMatchObject({ ack_source: 'developer', ack_note: null });
    expect(row(h, 'B')).toMatchObject({ ack_source: 'app', ack_note: null });
    expect(row(h, 'C')!.ack_note).toBe('x'.repeat(ACK_NOTE_MAX));
    expect(cleanAckNote(undefined)).toBe('');
  });

  it('only acts on a row still new: the second call acknowledges nothing and keeps the first who/note', () => {
    sight(h, [['license_name', 'Bluey', 3]]);
    const first = acknowledgeOdooValues(h, { field: 'license_name', value: 'Bluey' }, { at: 't1', by: 'Vi', source: 'app', note: 'first' });
    const second = acknowledgeOdooValues(h, { field: 'license_name', value: 'Bluey' }, { at: 't2', by: 'Other', source: 'app', note: 'second' });
    expect([first.length, second.length]).toEqual([1, 0]);
    expect(row(h, 'Bluey')).toMatchObject({ acknowledged_by: 'Vi', acknowledged_at: 't1', ack_note: 'first' });
  });

  it('a value nobody has seen is not created by acknowledging it', () => {
    expect(acknowledgeOdooValues(h, { field: 'license_name', value: 'Ghost' }, { at: 't', by: 'Vi', source: 'app' })).toEqual([]);
    expect(row(h, 'Ghost')).toBeUndefined();
  });

  it('an Odoo load that sees the value again keeps the acknowledgement and the note', () => {
    sight(h, [['license_name', 'Bluey', 3]]);
    acknowledgeOdooValues(h, { field: 'license_name', value: 'Bluey' }, { at: 't1', by: 'Vi', source: 'app', note: 'kept' });
    sight(h, [['license_name', 'Bluey', 5]], 'y.xlsx|2026-12-02T08:00:00');
    expect(row(h, 'Bluey')).toMatchObject({ status: 'acknowledged', ack_source: 'app', acknowledged_by: 'Vi', ack_note: 'kept', product_count: 5 });
  });
});
