// POST /api/rules/try/[unit] called directly: only the three shared groups that no check reads, bodies validated, nothing written,
// no file path accepted from the caller.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as route from '@/app/api/rules/try/[unit]/route';
import { getDbHandle } from '@/lib/db/client';
import { getDataDir } from '@/lib/db/paths';
import { exec } from '../../../helpers/memory-db';
import { COLUMNS, writeExport } from '../../sources-extra/xlsx-helper';
import { BASE, body, ctx, json, setup } from '../rules-drafts-api-fixtures';

const post = (unit: string, b: unknown, headers: Record<string, string> = {}) => route.POST(json(`/api/rules/try/${unit}`, b, headers), ctx({ unit }));
const columns = Object.entries(COLUMNS).map(([field, header]) => ({ field, header }));
const seedCollections = () => {
  const h = getDbHandle();
  exec(h, "INSERT INTO collections(handle, title, shopify_id) VALUES('christmas-cards','Christmas Cards',1),('funny-christmas','Funny Christmas',2)");
};
const tables = () => (getDbHandle().sqlite.prepare('select (select count(*) from collections) + (select count(*) from rule_drafts) + (select count(*) from rule_change_sets) + (select count(*) from jobs) as n').get() as { n: number }).n;

describe('/api/rules/try/[unit]', () => {
  it('has POST only', () => {
    expect(Object.keys(route).filter((k) => /^(GET|POST|PATCH|PUT|DELETE)$/.test(k))).toEqual(['POST']);
  });

  it.each(['thresholds', 'naming', 'nope', 'Seasons', '..%2Fx'])('404 for the unit "%s"', async (unit) => {
    setup();
    expect((await post(unit, {})).status).toBe(404);
  });

  it('seasons: the collections the keywords claim, and the other occasions that claim them', async () => {
    setup();
    seedCollections();
    const res = await post('seasons', { occasion: { keywords: ['card'], exclude_keywords: [] }, others: [{ name: 'Christmas', keywords: ['christmas'], exclude_keywords: [] }] });
    expect(res.status).toBe(200);
    expect(await body(res)).toEqual({ matched: [{ handle: 'christmas-cards', title: 'Christmas Cards' }], total: 1, alsoClaimedBy: { 'christmas-cards': ['Christmas'] }, collectionsRefreshedAt: null });
  });

  it('collection-children: the handles that are not real collections', async () => {
    setup();
    seedCollections();
    const res = await post('collection-children', { parents: [{ parent: 'christmas-cards', children: ['funny-christmas', 'funny-xmas'] }] });
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({ unknownHandles: [{ parent: 'christmas-cards', handle: 'funny-xmas' }], unknownParents: [], ok: false });
  });

  it('odoo-columns: no export in the upload folder is an answer, not an error', async () => {
    setup();
    getDbHandle();
    const res = await post('odoo-columns', { columns });
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({ file: null, ok: false });
  });

  it('odoo-columns: the newest export of the upload folder is read, whatever the caller sends', async () => {
    setup();
    const dir = path.join(getDataDir(), 'odoo');
    fs.mkdirSync(dir, { recursive: true });
    await writeExport(path.join(dir, 'export.xlsx'), []);
    const res = await post('odoo-columns', { columns: columns.map((c) => (c.field === 'sku' ? { ...c, header: 'Internal Reference' } : c)) });
    expect(await body(res)).toMatchObject({ file: { name: 'export.xlsx' }, notFoundHeaders: [{ field: 'sku', header: 'Internal Reference' }], ok: false });
    expect((await post('odoo-columns', { columns, file: '/etc/passwd' })).status).toBe(400);
    expect((await post('odoo-columns', { columns, path: '../x.xlsx' })).status).toBe(400);
  });

  it('writes no rows (collections, drafts, change sets, jobs)', async () => {
    setup();
    seedCollections();
    const before = tables();
    await post('seasons', { occasion: { keywords: ['card'], exclude_keywords: [] }, others: [] });
    await post('collection-children', { parents: [{ parent: 'a', children: ['b'] }] });
    await post('odoo-columns', { columns });
    expect(tables()).toBe(before);
  });

  it.each([
    ['seasons', 'no occasion', {}],
    ['seasons', 'an extra key', { occasion: { keywords: [], exclude_keywords: [] }, others: [], extra: 1 }],
    ['seasons', 'a keyword that is not a text', { occasion: { keywords: [1], exclude_keywords: [] }, others: [] }],
    ['seasons', 'an empty keyword', { occasion: { keywords: [''], exclude_keywords: [] }, others: [] }],
    ['seasons', 'too many other occasions', { occasion: { keywords: [], exclude_keywords: [] }, others: Array.from({ length: 101 }, () => ({ name: 'x', keywords: [], exclude_keywords: [] })) }],
    ['seasons', 'an over-long keyword', { occasion: { keywords: ['k'.repeat(201)], exclude_keywords: [] }, others: [] }],
    ['collection-children', 'no parents', {}],
    ['collection-children', 'an empty handle', { parents: [{ parent: 'a', children: [''] }] }],
    ['collection-children', 'too many bubbles under one parent', { parents: [{ parent: 'a', children: Array.from({ length: 501 }, () => 'b') }] }],
    ['odoo-columns', 'no columns', {}],
    ['odoo-columns', 'a column without a field', { columns: [{ header: 'x' }] }],
    ['odoo-columns', 'too many columns', { columns: Array.from({ length: 101 }, (_, i) => ({ field: `f${i}`, header: 'h' })) }],
  ])('400 for %s: %s', async (unit, _name, bad) => {
    setup();
    expect((await post(unit, bad)).status).toBe(400);
  });

  it('415 without a JSON content type, 400 for a body that is not JSON, 413 for a body over the limit', async () => {
    setup();
    const send = (init: RequestInit) => route.POST(new Request(new URL('/api/rules/try/seasons', BASE), { method: 'POST', ...init }), ctx({ unit: 'seasons' }));
    expect((await send({ body: '{}', headers: { 'content-type': 'text/plain' } })).status).toBe(415);
    expect((await send({ body: '{nope', headers: { 'content-type': 'application/json' } })).status).toBe(400);
    expect((await send({ body: 'x'.repeat(1024 * 1024 + 1), headers: { 'content-type': 'application/json' } })).status).toBe(413);
  });

  it('refuses a cross-site request', async () => {
    setup();
    expect((await post('seasons', { occasion: { keywords: [], exclude_keywords: [] }, others: [] }, { origin: 'http://evil.example' })).status).toBe(403);
  });
});
