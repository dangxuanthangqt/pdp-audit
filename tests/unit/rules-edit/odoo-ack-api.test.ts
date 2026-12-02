// POST /api/odoo-values/ack called directly: who and when come from the server, the value is taken as it is (no
// trimming), a bad field / value / note is a 400, an acknowledged value answers {acknowledged: 0} and is not an error,
// and the localhost + same-origin guard applies.
import { describe, expect, it } from 'vitest';
import { POST } from '@/app/api/odoo-values/ack/route';
import { getDbHandle } from '@/lib/db/client';
import { recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { BASE, ACTOR, body, ctx, json, setup } from './rules-drafts-api-fixtures';

const URL_ = '/api/odoo-values/ack';
const seed = () => {
  setup();
  recordOdooValueSightings(getDbHandle().sqlite, [{ field: 'license_name', value: 'Bluey', productCount: 3 }, { field: 'category', value: ' Padded ', productCount: 1 }], { at: '2026-12-01T10:00:00', source: 'x.xlsx|2026-11-11T10:00:00' });
};
const rows = () => getDbHandle().sqlite.prepare('select field, value, status, ack_source, acknowledged_by, ack_note from odoo_known_values order by field').all();

describe('POST /api/odoo-values/ack', () => {
  it('acknowledges one new value as the app user, note in ack_note; the second call says 0', async () => {
    seed();
    const res = await POST(json(URL_, { field: 'license_name', value: 'Bluey', note: ' kept\non one line ' }), ctx());
    expect([res.status, await body(res)]).toEqual([200, { acknowledged: 1 }]);
    expect(rows()).toEqual([
      { field: 'category', value: ' Padded ', status: 'new', ack_source: null, acknowledged_by: null, ack_note: null },
      { field: 'license_name', value: 'Bluey', status: 'acknowledged', ack_source: 'app', acknowledged_by: ACTOR, ack_note: 'kept on one line' },
    ]);
    const again = await POST(json(URL_, { field: 'license_name', value: 'Bluey' }), ctx());
    expect([again.status, await body(again)]).toEqual([200, { acknowledged: 0 }]);
  });

  it('keeps the value exactly as sent (spaces included)', async () => {
    seed();
    expect(await body(await POST(json(URL_, { field: 'category', value: ' Padded ' }), ctx()))).toEqual({ acknowledged: 1 });
  });

  it('a value nobody has seen answers 0 and creates nothing', async () => {
    seed();
    expect(await body(await POST(json(URL_, { field: 'license_name', value: 'Ghost' }), ctx()))).toEqual({ acknowledged: 0 });
    expect(rows()).toHaveLength(2);
  });

  it.each([
    ['an unknown field', { field: 'colour', value: 'x' }],
    ['no value', { field: 'license_name' }],
    ['an empty value', { field: 'license_name', value: '' }],
    ['a value over 200 characters', { field: 'license_name', value: 'v'.repeat(201) }],
    ['a note over 200 characters', { field: 'license_name', value: 'Bluey', note: 'n'.repeat(201) }],
    ['an extra key', { field: 'license_name', value: 'Bluey', by: 'me' }],
  ])('400 for %s, nothing written', async (_n, bad) => {
    seed();
    expect((await POST(json(URL_, bad), ctx())).status).toBe(400);
    expect(rows().every((r) => (r as { status: string }).status === 'new')).toBe(true);
  });

  it('415 without a JSON body, and the cross-site guard refuses another origin', async () => {
    seed();
    expect((await POST(new Request(new URL(URL_, BASE), { method: 'POST', body: 'a=b', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), ctx())).status).toBe(415);
    expect((await POST(json(URL_, { field: 'license_name', value: 'Bluey' }, { origin: 'http://evil.example' }), ctx())).status).toBeGreaterThanOrEqual(400);
    expect(rows().every((r) => (r as { status: string }).status === 'new')).toBe(true);
  });
});
