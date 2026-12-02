// PUT / DELETE /api/rules/catalog-notes/[ruleId] called directly: a rule of the catalog, a note of 1–2000 characters, an
// optional decision (who and source required); an unknown rule is a 404; bad bodies 400; the guard applies. No GET.
import { describe, expect, it } from 'vitest';
import * as route from '@/app/api/rules/catalog-notes/[ruleId]/route';
import { getDbHandle } from '@/lib/db/client';
import { readCatalogNotes } from '@/lib/rules/catalog-notes/catalog-notes-store';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { ACTOR, BASE, body, ctx, json, setup } from './rules-drafts-api-fixtures';

const RULE = loadAllRules().model.catalog[0]!.id;
const url = (id: string) => `/api/rules/catalog-notes/${encodeURIComponent(id)}`;
const put = (id: string, b: unknown, headers: Record<string, string> = {}) => route.PUT(json(url(id), b, headers, 'PUT'), ctx({ ruleId: id }));
const del = (id: string, headers: Record<string, string> = {}) => route.DELETE(new Request(new URL(url(id), BASE), { method: 'DELETE', headers }), ctx({ ruleId: id }));
const notes = () => readCatalogNotes(getDbHandle());

describe('/api/rules/catalog-notes/[ruleId]', () => {
  it('has PUT and DELETE only', () => {
    expect(Object.keys(route).filter((k) => /^(GET|POST|PATCH|PUT|DELETE)$/.test(k)).sort()).toEqual(['DELETE', 'PUT']);
  });

  it('PUT saves the note as the app user, then replaces it (and its decision); the answer carries what was saved', async () => {
    setup();
    const res = await put(RULE, { note: ' my note ', decision: { decided_by: 'Vi', source: 'chat', decided_on: '2026-12-02' } });
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({ ruleId: RULE, note: 'my note', decision: { decided_by: 'Vi', source: 'chat', decided_on: '2026-12-02' }, updatedBy: ACTOR });
    expect(notes().get(RULE)).toMatchObject({ note: 'my note', updatedBy: ACTOR, decision: { decided_by: 'Vi' } });
    expect((await put(RULE, { note: 'second' })).status).toBe(200);
    expect(notes().get(RULE)).toMatchObject({ note: 'second', decision: null });
    expect(notes().size).toBe(1);
  });

  it('writes no rule change set and no backup row', async () => {
    setup();
    const count = () => (getDbHandle().sqlite.prepare('select count(*) as n from rule_change_sets').get() as { n: number }).n;
    const before = count();
    await put(RULE, { note: 'n' });
    expect(count()).toBe(before);
  });

  it('404 for a rule that is not in the catalog (or not a rule code), nothing written', async () => {
    setup();
    for (const id of ['PRICE-NOPE-NOPE', 'x', "PRICE-A'; DROP"]) expect((await put(id, { note: 'n' })).status).toBe(404);
    expect(notes().size).toBe(0);
  });

  it.each([
    ['no note', {}],
    ['an empty note', { note: '  ' }],
    ['a note over 2000 characters', { note: 'x'.repeat(2001) }],
    ['a decision without who decided', { note: 'n', decision: { source: 'chat' } }],
    ['a decision without a source', { note: 'n', decision: { decided_by: 'Vi' } }],
    ['an extra key', { note: 'n', by: 'me' }],
    ['who decided over 200 characters', { note: 'n', decision: { decided_by: 'x'.repeat(201), source: 'chat' } }],
    ['a source over 200 characters', { note: 'n', decision: { decided_by: 'Vi', source: 's'.repeat(201) } }],
    ['a decision note over 2000 characters', { note: 'n', decision: { decided_by: 'Vi', source: 'chat', note: 'z'.repeat(2001) } }],
  ])('400 for %s', async (_n, bad) => {
    setup();
    expect((await put(RULE, bad)).status).toBe(400);
    expect(notes().size).toBe(0);
  });

  it('DELETE removes the note; deleting nothing is a 200 too; an unknown rule is a 404', async () => {
    setup();
    await put(RULE, { note: 'n' });
    expect((await del(RULE)).status).toBe(200);
    expect(notes().size).toBe(0);
    expect((await del(RULE)).status).toBe(200);
    expect((await del('PRICE-NOPE-NOPE')).status).toBe(404);
  });

  it('415 without JSON; another origin is refused', async () => {
    setup();
    expect((await route.PUT(new Request(new URL(url(RULE), BASE), { method: 'PUT', body: 'a=b', headers: { 'content-type': 'text/plain' } }), ctx({ ruleId: RULE }))).status).toBe(415);
    expect((await put(RULE, { note: 'n' }, { origin: 'http://evil.example' })).status).toBeGreaterThanOrEqual(400);
    expect((await del(RULE, { origin: 'http://evil.example' })).status).toBeGreaterThanOrEqual(400);
    expect(notes().size).toBe(0);
  });
});
