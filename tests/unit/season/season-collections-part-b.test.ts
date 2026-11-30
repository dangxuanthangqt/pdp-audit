// Port of tests/test_seasons.py collection matching, Part A/B and the light season refresh.
import { expect, it } from 'vitest';
import { checkResult, FAIL, PASS } from '@/lib/checks/model';
import { PRICE, SEASON_ITEM } from '@/lib/domain/check-items';
import type { CheckProductsFn } from '../../helpers/contracts/scan-contract';
import { exec, scalar } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { withPytestIds } from '../../helpers/pytest-ids';
import { CFG, freshCatalog, seasonStorefront, seed } from './season-test-setup';

const T = 'tests/test_seasons.py::';
const seasons = () => portedModule('lib/season/seasons.ts');
const filters = async (over = {}) => ({ ...(await portedModule('lib/views/filters.ts')).DEFAULT_FILTERS, ...over });

// ---------------------------------------------------------------- collections
it.each(withPytestIds(`${T}test_collection_matching`, [
  ['Christmas', 'pop-up-christmas-cards', 'Christmas Cards', true],
  ['Christmas', 'holiday-ornament-card-packs', 'Holiday Ornament Card Packs', true],
  ['Christmas', 'christmas-in-july', 'Christmas in July', false], // excluded
  ['New Year', 'new-years-cards', "New Year's Cards", true],
  ['New Year', 'lunar-new-year', 'Lunar New Year', false], // excluded
  ['Mother’s Day', 'momentous-gifts', 'Momentous Gifts', false], // whole words only
  ['Fall', 'waterfall-cards', 'Waterfall', false],
  ['Valentine’s Day', 'valentines-day-cards-for-her', "Valentine's Day Cards for Her", true],
] as [string, string, string, boolean][]))('%s', async (_id, occ, handle, title, expected) => {
  expect((await seasons()).matchesCollection(CFG.occasions[occ]!, handle, title)).toBe(expected);
});

it(`[py:${T}test_part_b_collection_wins_and_counts_as_issue]`, async () => {
  const conn = seed();
  const s = (await seasons()).seasonSummary(conn, 'Christmas', CFG, { doneKeys: new Set(), skuOf: {} });
  expect(s.collections.map((c) => c.handle)).toEqual(['christmas-cards']);
  // in-coll is in a Christmas collection → only Part A; bday-only is in a non-Christmas collection → Part B
  expect([...s.part_b_handles].sort()).toEqual(['bday-only', 'gap']);
  expect(s.not_on_site).toEqual(['LP9']);

  const { seasonView } = await portedModule('lib/views/season-view.ts');
  const v = seasonView(conn, 'Christmas', await filters(), CFG);
  const p = v.products.find((x) => x.handle === 'gap')!;
  const gap = p.rows.find((r) => r.item === SEASON_ITEM)!;
  expect(gap.status).toBe('MANUAL');
  expect(gap.reason).toBe('Not yet in any Christmas collection');
  expect(v.with_issues).toBe(2);
  const only = seasonView(conn, 'Christmas', await filters({ q: 'gap' }), CFG);
  expect(only.products.map((x) => x.handle)).toEqual(['gap']);
});

it(`[py:${T}test_season_row_not_on_collection_pages]`, async () => {
  const conn = seed();
  const rows = (await portedModule('lib/views/product-view.ts')).collectionProducts(conn, 'christmas-cards');
  for (const r of rows[0]!.rows) expect(r.item).not.toBe(SEASON_ITEM);
});

it(`[py:${T}test_stale_lists_are_flagged]`, async () => {
  const conn = seed();
  exec(conn, "UPDATE collections SET members_refreshed_at=NULL, last_scanned_at=NULL WHERE handle='christmas-cards'");
  const s = (await seasons()).seasonSummary(conn, 'Christmas', CFG, { doneKeys: new Set(), skuOf: {} });
  expect(s.not_loaded).toBe(1);
  expect(s.stale).toBe(1);
});

it(`[py:${T}test_refresh_season_is_light]`, async () => {
  // Vi 2026-11-20 (after HTTP 429s): Part B is checked from the catalog index; a PDP page is opened only when the
  // Flash Sale badge is unknown and a price result is FAIL/MANUAL. No per-product .js requests.
  const conn = seed();
  exec(conn, "UPDATE products SET flash_sale=NULL WHERE handle IN ('gap', 'bday-only', 'in-coll')");
  freshCatalog(conn);
  const real = (await portedModule('lib/scan/check-collection.ts')).checkProducts;
  const calls: string[][] = [];
  const fake: CheckProductsFn = async (conn_, rows, only) => {
    const run = await real(conn_, rows, only);
    calls.push(rows.map((r) => r.handle).sort());
    if (calls.length === 1) { // first pass: gap and bday-only fail on price, nothing else
      run.price = rows.map((r) => [r, [checkResult(PRICE, ['gap', 'bday-only'].includes(r.handle) ? FAIL : PASS, 'x')]]);
    }
    return run;
  };
  const paths: string[] = [];
  const { refreshSeason } = await portedModule('lib/season/refresh-season.ts');
  const run = await refreshSeason(conn, 'Christmas', { sf: await seasonStorefront(paths), cfg: CFG, checkProducts: fake });
  expect(run.refreshed).toEqual([]); // Part A list is fresh: not re-read
  expect(run.collections).toBe(1);
  expect(run.partB).toBe(2);
  expect(paths.filter((p) => p.endsWith('.js'))).toEqual([]);
  expect(paths.filter((p) => p.startsWith('/products/')).sort()).toEqual(['/products/bday-only', '/products/gap']);
  expect(run.pdpFetched).toBe(2);
  expect(run.gone).toEqual(['bday-only']);
  expect(calls).toEqual([['bday-only', 'gap'], ['gap']]); // re-checked with the badge; the gone product dropped
  expect(scalar(conn, "SELECT flash_sale FROM products WHERE handle='gap'")).toBe(0);
});

it(`[py:${T}test_refresh_season_no_pdp_when_badges_known]`, async () => {
  const conn = seed(); // flash_sale known (0) for every product
  freshCatalog(conn);
  const paths: string[] = [];
  const { refreshSeason } = await portedModule('lib/season/refresh-season.ts');
  const run = await refreshSeason(conn, 'Christmas', { sf: await seasonStorefront(paths), cfg: CFG });
  expect(run.partB).toBe(2);
  expect(run.pdpFetched).toBe(0);
  expect(paths.filter((p) => p.startsWith('/products/'))).toEqual([]);
  expect(scalar(conn, "SELECT COUNT(*) FROM check_results WHERE handle='gap'") as number).toBeGreaterThan(0);
});
