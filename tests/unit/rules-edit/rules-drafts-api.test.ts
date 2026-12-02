// The routes app/api/rules/{drafts,export,schema} called directly: the answers for a bad file (411/413/415/400) and a bad
// body (400/415), export and schema, and the localhost + same-origin guard of every method.
import { describe, expect, it } from 'vitest';
import { POST as applyPost } from '@/app/api/rules/drafts/[id]/apply/route';
import { DELETE as draftDelete, GET as draftGet } from '@/app/api/rules/drafts/[id]/route';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { GET as exportGet } from '@/app/api/rules/export/route';
import { GET as schemaGet } from '@/app/api/rules/schema/route';
import { MAX_RULE_FILE_BYTES } from '@/lib/rules/edit/rule-file-upload';
import { ruleFileJsonSchema } from '@/lib/rules/edit/rule-file-json-schema';
import { BASE, body, ctx, json, multipart, setup, sets, upload } from './rules-drafts-api-fixtures';

describe('POST /api/rules/drafts: bad input', () => {
  it('a bad file or body: 415 wrong type, 413 too large, 411 without Content-Length, 400 not a file / not UTF-8 / empty / bad JSON body', async () => {
    setup();
    expect((await draftsPost(await upload('rules.xlsx', '{}'), ctx())).status).toBe(415);
    expect((await draftsPost(await upload('rules.json', '{}', 'application/zip'), ctx())).status).toBe(415);
    expect((await draftsPost(await upload('rules.json', 'x'.repeat(MAX_RULE_FILE_BYTES + 1)), ctx())).status).toBe(413);
    expect((await draftsPost(await upload('rules.json', ''), ctx())).status).toBe(400);
    const noLength = new Request(new URL('/api/rules/drafts', BASE), { method: 'POST', body: 'x', headers: { 'content-type': 'multipart/form-data; boundary=zz' } });
    expect((await draftsPost(noLength, ctx())).status).toBe(411);
    const garbage = new Request(new URL('/api/rules/drafts', BASE), { method: 'POST', body: 'x', headers: { 'content-type': 'multipart/form-data; boundary=zz', 'content-length': '1' } });
    expect((await draftsPost(garbage, ctx())).status).toBe(400);
    const notUtf8 = await multipart(new File([Uint8Array.from([0x7b, 0xff, 0x7d])], 'a.json', { type: 'application/json' }));
    expect((await draftsPost(notUtf8, ctx())).status).toBe(400);
    const notJson = new Request(new URL('/api/rules/drafts', BASE), { method: 'POST', body: 'a=b', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    expect((await draftsPost(notJson, ctx())).status).toBe(415);
    expect((await draftsPost(json('/api/rules/drafts', { unit: 'shared/thresholds' }), ctx())).status).toBe(400); // no value
    expect((await draftsPost(json('/api/rules/drafts', { units: [] }), ctx())).status).toBe(400);
    expect((await draftsPost(json('/api/rules/drafts', { unit: 'x', value: 1, extra: true }), ctx())).status).toBe(400);
    expect(sets()).toHaveLength(1);
  });

  it('a file whose text is not valid JSON is a normal answer with the blocking issue, not an error', async () => {
    setup();
    const out = await body(await draftsPost(await upload('rules.json', '{nope'), ctx()));
    expect(out).toMatchObject({ draftId: null, canApply: false, blocking: [expect.objectContaining({ code: 'RULE_FILE_INVALID' })] });
  });
});

describe('GET /api/rules/export and /api/rules/schema', () => {
  it('export: the rules as a full file, downloadable, named with the rules version and date', async () => {
    setup();
    const res = await exportGet(new Request(`${BASE}/api/rules/export`), ctx());
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="pdp-audit-rules-1-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(res.headers.get('content-type')).toMatch(/^application\/json/);
    const file = JSON.parse(await res.text()) as { format: string; scope: string; rules_version: number; units: unknown[] };
    expect([file.format, file.scope, file.rules_version, file.units.length]).toEqual(['pdp-audit-rules', 'full', 1, 80]);
  });

  it('schema: the generated JSON Schema, unchanged', async () => {
    const res = await schemaGet(new Request(`${BASE}/api/rules/schema`), ctx());
    expect(res.status).toBe(200);
    expect(JSON.parse(await res.text())).toEqual(JSON.parse(JSON.stringify(ruleFileJsonSchema())));
  });
});

describe('the localhost and same-origin guard', () => {
  it('every method of every route refuses a cross-site Origin, a foreign Host and Sec-Fetch-Site: cross-site (403)', async () => {
    setup();
    const evil = { origin: 'https://evil.example' };
    const rebinding = (path: string, method: string) => new Request(`http://attacker.example:3000${path}`, { method });
    const calls: [string, () => Promise<Response>][] = [
      ['drafts POST', () => draftsPost(json('/api/rules/drafts', { undoOf: 1 }, evil), ctx())],
      ['drafts GET id', () => draftGet(new Request(`${BASE}/api/rules/drafts/1`, { headers: evil }), ctx({ id: '1' }))],
      ['drafts DELETE', () => draftDelete(new Request(`${BASE}/api/rules/drafts/1`, { method: 'DELETE', headers: evil }), ctx({ id: '1' }))],
      ['apply', () => applyPost(json('/api/rules/drafts/1/apply', { reason: 'x' }, evil), ctx({ id: '1' }))],
      ['export', () => exportGet(new Request(`${BASE}/api/rules/export`, { headers: evil }), ctx())],
      ['schema', () => schemaGet(new Request(`${BASE}/api/rules/schema`, { headers: { 'sec-fetch-site': 'cross-site' } }), ctx())],
      ['export rebinding', () => exportGet(rebinding('/api/rules/export', 'GET'), ctx())],
      ['upload rebinding', () => draftsPost(rebinding('/api/rules/drafts', 'POST'), ctx())],
    ];
    for (const [name, call] of calls) expect((await call()).status, name).toBe(403);
    expect((await exportGet(new Request(`${BASE}/api/rules/export`, { headers: { origin: BASE } }), ctx())).status).toBe(200);
    expect(sets()).toHaveLength(1);
  });
});
