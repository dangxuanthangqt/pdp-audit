// Port of tests/test_web.py "filters", "dashboard + export".
import { expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { portedModule } from '../../helpers/ported-module';
import { filters, loadWorkbook, productRow, rowValues, seededConn, sheetNames } from './web-test-setup';

const T = 'tests/test_web.py::';
const checkCollection = async (conn: DbHandle, h: string) =>
  (await portedModule('lib/scan/check-collection.ts')).checkCollection(conn, h);

it(`[py:${T}test_collection_filters]`, async () => {
  const conn = seededConn();
  await checkCollection(conn, 'xmas');
  const { collectionView } = await portedModule('lib/views/collection-view.ts');
  const handles = async (over = {}) => collectionView(conn, 'xmas', await filters(over)).products.map((p) => p.handle);
  expect(await handles()).toEqual(['penguin', 'moose', 'tree']); // live page order
  const issues = collectionView(conn, 'xmas', await filters({ issues: true, area: 'price' }));
  expect(issues.products.map((p) => p.handle)).toEqual(['moose']); // $30 Plushpop = FAIL
  for (const r of issues.products[0]!.shown_rows!) expect(r.area).toBe('price');
  expect(await handles({ q: 'lp16003' })).toEqual(['tree']);
  expect(await handles({ config: 'Lovepop Card' })).toEqual(['tree']);
  (await portedModule('lib/signoff/done.ts')).markDone(conn, await productRow(conn, 'tree'));
  expect(await handles()).not.toContain('tree');
  expect(await handles({ show_done: true })).toContain('tree');
});

it(`[py:${T}test_filters_round_trip_query_string]`, async () => {
  const { filtersFromQuery, filtersToQuery, DEFAULT_FILTERS } = await portedModule('lib/views/filters.ts');
  const f = filtersFromQuery({ issues: '1', area: 'price', status: 'FAIL', q: 'LP1', page: '2', bogus: 'x' });
  expect(f.issues).toBe(true);
  expect(f.area).toBe('price');
  expect(f.status).toBe('FAIL');
  expect(f.page).toBe(2);
  expect(filtersFromQuery(Object.fromEntries(filtersToQuery(f).split('&').map((p) => p.split('=') as [string, string])))).toEqual(f);
  expect(filtersFromQuery({ area: 'nonsense', status: 'WHATEVER' })).toEqual(DEFAULT_FILTERS);
});

it(`[py:${T}test_dashboard_counts]`, async () => {
  const conn = seededConn();
  await checkCollection(conn, 'xmas');
  const { RuleProvider } = await portedModule('lib/season/holiday-providers.ts');
  const d = await (await portedModule('lib/views/dashboard.ts')).dashboard(conn, { providers: [new RuleProvider()] });
  const col = d.collections.find((c) => c.handle === 'xmas')!;
  expect(col.fail).toBeGreaterThanOrEqual(1);
  expect(col.pending).toBe(3);
  expect(col.done).toBe(0);
  expect(d.tiles.audited).toBe(3);
  expect(d.tiles.pending_images).toBe(3);
});

it(`[py:${T}test_excel_export]`, async () => {
  const conn = seededConn();
  await checkCollection(conn, 'xmas');
  (await portedModule('lib/signoff/reviews.ts')).setReview(conn, 'LP16002', 'price', { reviewStatus: 'NEEDS_FIX', note: 'too high', autoStatus: 'FAIL' });
  const wb = await loadWorkbook(await (await portedModule('lib/export/build-workbook.ts')).buildWorkbook(conn, [['xmas', null]]));
  expect(sheetNames(wb)).toEqual(['Summary', 'Price', 'Name', 'Description', 'Image-Description']);
  const ws = wb.getWorksheet('Price')!;
  expect(rowValues(ws, 1)[0]!.slice(0, 4)).toEqual(['Collection', 'SKU', 'Title', 'PDP URL']);
  // openpyxl freeze_panes == "A2": first row frozen, no frozen column
  expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  expect((ws.views[0] as { xSplit?: number }).xSplit ?? 0).toBe(0);
  expect(ws.autoFilter).toBeTruthy();
  const moose = rowValues(ws, 2).filter((r) => r[1] === 'LP16002' && r[6] === 'Price')[0]!;
  expect(moose[9]).toBe('FAIL');
  expect(moose[11]).toBe('Needs fix');
  expect(moose[12]).toBe('too high');
  expect(wb.getWorksheet('Summary')!.getCell('A2').value).toBe('xmas');
});
