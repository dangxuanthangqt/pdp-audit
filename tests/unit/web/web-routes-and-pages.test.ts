// Port of tests/test_web.py "web API" (FastAPI TestClient): Next.js route handlers called directly and Server
// Component pages rendered by tests/helpers/render-server-page.ts. The app reads the DB from env PDP_DATA_DIR.
import { expect, it } from 'vitest';
import { closeHandle } from '@/lib/db/client';
import { insertOdoo } from '../../helpers/builders';
import { exec } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { renderPage } from '../../helpers/render-server-page';
import { appDb, getRequest, jsonRequest, loadWorkbook, noParams, rowValues, sheetNames, tmp } from './web-test-setup';

const T = 'tests/test_web.py::';
const done = () => portedModule('lib/signoff/done.ts');
const collectionPage = () => portedModule('app/(pages)/collections/[handle]/page.tsx');
const exportGet = async (url: string) => (await portedModule('app/api/export/route.ts')).GET(getRequest(url), noParams);

it(`[py:${T}test_pages_render]`, async () => {
  const file = await appDb();
  const conn = tmp.connect(file);
  exec(conn, 'INSERT INTO products(handle, sku, title, price, available, variant_count, image_urls, flash_sale, ' +
    "last_seen_at) VALUES('wreath','LP16009','Wreath Pop-Up Card',13,1,1,'[]',0,'2026-11-12T09:00:00')");
  insertOdoo(conn, 'LP16009', 'Lovepop Card', null, 1, { sku: 'LP16009', product_configuration: 'Lovepop Card', occasion: 'Christmas' });
  closeHandle(conn);
  const dashboardPage = await portedModule('app/(pages)/page.tsx');
  let r = await renderPage(dashboardPage, '/');
  expect(r.status).toBe(200);
  expect(r.text).toContain('Christmas');
  expect(r.text).toContain('Missing reference');
  r = await renderPage(await collectionPage(), '/collections/xmas?issues=1', { handle: 'xmas' });
  expect(r.status).toBe(200);
  expect(r.text).toContain('Christmas Moose Plushpop Card');
  expect(r.text).not.toContain('Tree Pop-Up Card');
  expect(r.text).toContain('href="/image-check?collection=xmas"'); // the image hint links to the Image check screen
  expect((await renderPage(await collectionPage(), '/collections/never-scanned', { handle: 'never-scanned' })).status).toBe(200);
  const open = await (await portedModule('app/(pages)/open/route.ts')).GET(getRequest('/open?ref=https://www.lovepop.com/collections/xmas'), noParams);
  expect(new URL(open.headers.get('location')!, 'http://127.0.0.1:3000').pathname).toBe('/collections/xmas');
  expect((await renderPage(dashboardPage, '/')).text).toContain('Priority – upcoming seasons');
  const seasonPage = await portedModule('app/(pages)/season/[slug]/page.tsx');
  r = await renderPage(seasonPage, '/season/christmas', { slug: 'christmas' });
  expect(r.status).toBe(200);
  expect(r.text).toContain('Seasonal collections');
  expect(r.text).toContain('Not yet in any Christmas collection');
  expect((await renderPage(seasonPage, '/season/no-such-day', { slug: 'no-such-day' })).status).toBe(404);
  const x = await exportGet('/api/export?season=christmas');
  expect(x.status).toBe(200);
  expect(sheetNames(await loadWorkbook(await x.arrayBuffer()))).toContain('Season');
});

it(`[py:${T}test_review_and_done_api]`, async () => {
  const file = await appDb();
  const review = (await portedModule('app/api/reviews/route.ts')).POST;
  const post = async (body: unknown) => review(jsonRequest('/api/reviews', body), noParams);
  expect((await (await post({ key: 'LP16002', handle: 'moose', item: 'price', review_status: 'NEEDS_FIX' })).json()).review_status).toBe('NEEDS_FIX');
  expect((await (await post({ key: 'LP16002', handle: 'moose', item: 'price', note: 'x' })).json()).note).toBe('x');
  expect((await post({ key: 'LP16002', handle: 'moose', item: 'nope' })).status).toBe(400);
  const bulk = (await portedModule('app/api/reviews/bulk/route.ts')).POST;
  expect((await (await bulk(jsonRequest('/api/reviews/bulk', { rows: [{ key: 'LP16001', handle: 'penguin', item: 'price' }],
    review_status: 'OK' }), noParams)).json()).ok).toBe(true);
  const signoffs = (await portedModule('app/api/signoffs/route.ts')).POST;
  expect((await (await signoffs(jsonRequest('/api/signoffs', { action: 'done', handles: ['penguin'], note: 'fine' }), noParams)).json()).done).toBe(1);
  let c = tmp.connect(file);
  const D = await done();
  expect(D.isDone(c, 'LP16001')).toBe(true);
  expect((await portedModule('lib/signoff/reviews.ts')).reviewMap(c, 'LP16002')['price']!.status_at_review).toBe('FAIL');
  closeHandle(c);
  expect((await renderPage(await collectionPage(), '/collections/xmas', { handle: 'xmas' })).text).not.toContain('Holiday Penguin');
  expect((await (await signoffs(jsonRequest('/api/signoffs', { action: 'undo', key: 'LP16001', handle: 'penguin' }), noParams)).json()).ok).toBe(true);
  // "Mark all PASS done" skips products with issues or a Needs-fix review
  const doneAllPass = (await portedModule('app/api/collections/[handle]/done-all-pass/route.ts')).POST;
  const r = await (await doneAllPass(jsonRequest('/api/collections/xmas/done-all-pass', {}), { params: Promise.resolve({ handle: 'xmas' }) })).json();
  c = tmp.connect(file);
  expect(D.isDone(c, 'LP16002')).toBe(false);
  closeHandle(c);
  expect(r.ok).toBe(true);
});

it(`[py:${T}test_export_endpoint]`, async () => {
  await appDb();
  const r = await exportGet('/api/export?collection=xmas&issues=1');
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')!.startsWith('application/vnd.openxml')).toBe(true);
  const wb = await loadWorkbook(await r.arrayBuffer());
  const skus = new Set(rowValues(wb.getWorksheet('Price')!, 2).map((row) => row[1]));
  expect(skus).toEqual(new Set(['LP16002']));
});
