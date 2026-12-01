// Route handlers of phase 06 called directly (the app DB is a temp dir through env PDP_DATA_DIR): body / param
// validation, server-side product keys, the localhost + same-origin guard, read routes, export, rules, backup.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle } from '@/lib/db/client';
import { checkCollection } from '@/lib/scan/check-collection';
import { isDone } from '@/lib/signoff/done';
import { reviewMap } from '@/lib/signoff/reviews';
import { integrityCheck } from '@/lib/migrate/backup';
import { POST as backup } from '@/app/api/backup/route';
import { GET as collectionsList } from '@/app/api/collections/route';
import { GET as collectionGet } from '@/app/api/collections/[handle]/route';
import { POST as doneAllPass } from '@/app/api/collections/[handle]/done-all-pass/route';
import { GET as exportGet } from '@/app/api/export/route';
import { GET as productGet } from '@/app/api/products/[handle]/route';
import { POST as reviewPost } from '@/app/api/reviews/route';
import { POST as bulkPost } from '@/app/api/reviews/bulk/route';
import { GET as rulesGet } from '@/app/api/rules/route';
import { GET as seasonGet } from '@/app/api/season/[slug]/route';
import { POST as signoffsPost } from '@/app/api/signoffs/route';
import { seedWeb } from '../../helpers/builders';
import { one, tmpPathFixture } from '../../helpers/memory-db';

process.env.PDP_HOLIDAYS_OFFLINE = '1';
const tmp = tmpPathFixture();
const BASE = 'http://127.0.0.1:3000';
const params = (p: Record<string, string> = {}) => ({ params: Promise.resolve(p) });
const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(new URL(url, BASE), { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });
const get = (url: string, base = BASE) => new Request(new URL(url, base));

async function app(): Promise<string> {
  const file = tmp.useAppDb();
  const c = tmp.connect(file);
  seedWeb(c);
  await checkCollection(c, 'xmas');
  closeHandle(c);
  return file;
}
const withDb = <T>(file: string, fn: (c: ReturnType<typeof tmp.connect>) => T): T => {
  const c = tmp.connect(file);
  try {
    return fn(c);
  } finally {
    closeHandle(c);
  }
};

describe('mutations', () => {
  it('reviews: key derived from the handle; 400 bad item, 404 unknown handle, 409 stale key, rule_wrong kept', async () => {
    const file = await app();
    const r = await reviewPost(post('/api/reviews', { handle: 'moose', item: 'price', review_status: 'NEEDS_FIX', rule_wrong: true }), params());
    expect(await r.json()).toEqual({ ok: true, review_status: 'NEEDS_FIX', note: null, rule_wrong: true });
    expect(withDb(file, (c) => reviewMap(c, 'LP16002').price)).toMatchObject({ status_at_review: 'FAIL', rule_wrong: true });
    expect((await reviewPost(post('/api/reviews', { handle: 'moose', item: 'nope' }), params())).status).toBe(400);
    expect((await reviewPost(post('/api/reviews', { handle: 'moose', item: 'price', review_status: 'MAYBE' }), params())).status).toBe(400);
    expect((await reviewPost(post('/api/reviews', { handle: 'ghost', item: 'price', note: 'x' }), params())).status).toBe(404);
    const stale = await reviewPost(post('/api/reviews', { key: 'LP0', handle: 'moose', item: 'price', note: 'x' }), params());
    expect([stale.status, (await stale.json()).error]).toEqual([409, expect.stringContaining("is now 'LP16002'")]);
    expect((await reviewPost(post('/api/reviews', { handle: 'moose', item: 'price', note: 'x'.repeat(5001) }), params())).status).toBe(400);
  });

  it('refuses cross-site, non-loopback and non-JSON requests', async () => {
    await app();
    const body = { handle: 'moose', item: 'price', note: 'x' };
    expect((await reviewPost(post('/api/reviews', body, { origin: 'https://evil.example' }), params())).status).toBe(403);
    const rebinding = new Request('http://attacker.example:3000/api/reviews', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
    expect((await reviewPost(rebinding, params())).status).toBe(403);
    const form = new Request(new URL('/api/reviews', BASE), { method: 'POST', body: 'handle=moose', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    expect((await reviewPost(form, params())).status).toBe(415);
    expect((await reviewPost(post('/api/reviews', body, { origin: BASE }), params())).status).toBe(200);
  });

  it('bulk reviews apply all rows or none', async () => {
    const file = await app();
    const bad = await bulkPost(post('/api/reviews/bulk', { rows: [{ handle: 'moose', item: 'price' }, { handle: 'ghost', item: 'price' }], review_status: 'OK' }), params());
    expect(bad.status).toBe(404);
    expect(withDb(file, (c) => reviewMap(c, 'LP16002'))).toEqual({});
    expect((await bulkPost(post('/api/reviews/bulk', { rows: [{ handle: 'moose', item: 'price' }] }), params())).status).toBe(400);
    const ok = await bulkPost(post('/api/reviews/bulk', { rows: [{ handle: 'moose', item: 'price' }, { handle: 'tree', item: 'name_spelling' }], review_status: 'OK' }), params());
    expect(await ok.json()).toEqual({ ok: true, updated: 2 });
  });

  it('signoffs by action: done (unknown handles skipped), note, undo; done-all-pass skips products with issues', async () => {
    const file = await app();
    const done = await signoffsPost(post('/api/signoffs', { action: 'done', handles: ['penguin', 'ghost'], note: 'fine' }), params());
    expect(await done.json()).toEqual({ ok: true, done: 1, skipped: ['ghost'] });
    expect((await signoffsPost(post('/api/signoffs', { action: 'note', handle: 'penguin', note: 'n2' }), params())).status).toBe(200);
    expect((await signoffsPost(post('/api/signoffs', { action: 'note', key: 'LP16003', note: 'x' }), params())).status).toBe(404);
    expect((await signoffsPost(post('/api/signoffs', { action: 'note', note: 'x' }), params())).status).toBe(400);
    expect((await signoffsPost(post('/api/signoffs', { action: 'explode' }), params())).status).toBe(400);
    expect(withDb(file, (c) => one(c, "SELECT note FROM signoffs WHERE sku='LP16001'")!.note)).toBe('n2');
    expect((await signoffsPost(post('/api/signoffs', { action: 'undo', key: 'LP16001', handle: 'penguin' }), params())).status).toBe(200);
    expect(withDb(file, (c) => isDone(c, 'LP16001'))).toBe(false);
    const all = await doneAllPass(post('/api/collections/xmas/done-all-pass', {}), params({ handle: 'xmas' }));
    expect((await all.json()).ok).toBe(true);
    expect(withDb(file, (c) => isDone(c, 'LP16002'))).toBe(false); // moose has a FAIL
    expect((await doneAllPass(post('/x', {}), params({ handle: '../etc' }))).status).toBe(400);
  });
});

describe('read routes', () => {
  it('product by handle: 200, 404 unknown, 400 for a handle with "/", "%20" or "."', async () => {
    await app();
    const r = await productGet(get('/api/products/moose'), params({ handle: 'moose' }));
    expect((await r.json()).collections).toEqual([{ handle: 'xmas', title: 'Christmas' }]);
    expect((await productGet(get('/api/products/ghost'), params({ handle: 'ghost' }))).status).toBe(404);
    for (const bad of ['a/b', 'a%20b', 'a b', '.', '..']) expect((await productGet(get('/x'), params({ handle: bad }))).status).toBe(400);
  });

  it('collection view with filters, the collections table, season view, export', async () => {
    await app();
    const v = await (await collectionGet(get('/api/collections/xmas?issues=1&area=price'), params({ handle: 'xmas' }))).json();
    expect(v.products.map((p: { handle: string }) => p.handle)).toEqual(['moose']);
    expect((await (await collectionsList(get('/api/collections?all=1'), params())).json()).collections_total).toBe(1);
    expect((await seasonGet(get('/api/season/christmas'), params({ slug: 'christmas' }))).status).toBe(200);
    expect((await seasonGet(get('/api/season/no-such-day'), params({ slug: 'no-such-day' }))).status).toBe(404);
    const x = await exportGet(get('/api/export?collection=xmas'), params());
    expect(x.headers.get('content-disposition')).toMatch(/^attachment; filename="pdp-audit-xmas-\d{8}-\d{4}\.xlsx"$/);
    expect((await exportGet(get('/api/export?collection=..%2Fx'), params())).status).toBe(400);
    expect((await exportGet(get('/api/export'), params())).status).toBe(200);
  });

  it('rules: version, last change and issues of the rules in use; a Python copy by file name only, never a path', async () => {
    await app();
    const list = await (await rulesGet(get('/api/rules'), params())).json();
    expect(list).toEqual({ rules: { version: '1', lastChange: null, issues: expect.any(Array) } }); // the test source; no change set here
    expect(list.rules.issues.filter((i: { severity: string }) => i.severity === 'error')).toEqual([]);
    const one = await (await rulesGet(get('/api/rules?name=settings.yaml'), params())).json();
    expect(one).toMatchObject({ file: 'config/settings.yaml', text: expect.any(String) });
    for (const bad of ['../package.json', '/etc/passwd', 'config/settings.yaml']) {
      expect((await rulesGet(get(`/api/rules?name=${encodeURIComponent(bad)}`), params())).status).toBe(404);
    }
  });

  it('backup writes an integrity-checked copy into the data folder', async () => {
    const file = await app();
    const r = await (await backup(new Request(new URL('/api/backup', BASE), { method: 'POST' }), params())).json();
    expect(r).toMatchObject({ ok: true, integrity: 'ok', file: expect.stringMatching(/^audit-\d{8}-\d{6}(-\d+)?\.db$/) });
    const copy = path.join(path.dirname(file), 'backups', r.file);
    expect(fs.existsSync(copy) && integrityCheck(copy)).toBe('ok');
  });
});
