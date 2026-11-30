// Port of tests/test_seasons.py collections active on the site (Vi 2026-11-20), slugs and the dashboard panel.
import { expect, it } from 'vitest';
import { exec, getMeta, one } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { CFG, seasonStorefront, seed } from './season-test-setup';

const T = 'tests/test_seasons.py::';
const seasons = () => portedModule('lib/season/seasons.ts');
const siteLinks = () => portedModule('lib/scan/site-links.ts');

const HOME = '<nav><a href="/collections/christmas-cards">Christmas</a>' +
  '<a href="https://www.lovepop.com/collections/Birthday?sort=x">B</a></nav>' +
  '<a href="/products/foo">p</a><a href="/collections/not-in-shopify">?</a>';

it(`[py:${T}test_site_link_handles]`, async () => {
  expect((await portedModule('lib/fetch/html-parse.ts')).siteLinkHandles(HOME)).toEqual(new Set(['christmas-cards', 'birthday', 'not-in-shopify']));
});

it(`[py:${T}test_only_linked_collections_are_seasonal_and_shown]`, async () => {
  const conn = seed();
  exec(conn, "INSERT INTO collections(handle, title) VALUES('christmas-old-promo', 'Christmas Old Promo')");
  const { seasonalCollections } = await seasons();
  // before the home page was ever read: every published collection counts
  expect(seasonalCollections(conn, CFG.occasions['Christmas']!).length).toBe(2);
  const sf = await seasonStorefront([], '<a href="/collections/christmas-cards">X</a>');
  expect(await (await siteLinks()).refreshSiteLinks(conn, sf)).toBe(1);
  expect(seasonalCollections(conn, CFG.occasions['Christmas']!).map((c) => c.handle)).toEqual(['christmas-cards']);
  const { dashboard } = await portedModule('lib/views/dashboard.ts');
  const d = await dashboard(conn, { today: '2026-11-20', providers: [] });
  expect(d.collections.map((c) => c.handle)).toEqual(['christmas-cards']);
  expect(d.collections_total).toBe(3);
  expect(d.collections_on_site).toBe(1);
  expect((await dashboard(conn, { today: '2026-11-20', providers: [], showAll: true })).collections.length).toBe(3);
});

it(`[py:${T}test_bad_home_page_keeps_previous_links]`, async () => {
  const conn = seed();
  const { refreshSiteLinks } = await siteLinks();
  await refreshSiteLinks(conn, await seasonStorefront([], '<a href="/collections/christmas-cards">X</a>'));
  expect(await refreshSiteLinks(conn, await seasonStorefront([], '<html>maintenance</html>'))).toBeNull();
  expect(one(conn, 'SELECT handle FROM collections WHERE on_site=1')!.handle).toBe('christmas-cards');
  expect(getMeta(conn, 'site_links_error')).toContain('no collection link');
});

it(`[py:${T}test_slugs]`, async () => {
  const { slug, occasionFromSlug } = await seasons();
  expect(slug('Valentine’s Day')).toBe('valentines-day');
  expect(occasionFromSlug(CFG, 'st-patricks-day')).toBe('St. Patrick’s Day');
  expect(occasionFromSlug(CFG, '4th-of-july')).toBe('4th of July');
});

it(`[py:${T}test_dashboard_panel_offline]`, async () => {
  const conn = seed();
  const { RuleProvider } = await portedModule('lib/season/holiday-providers.ts');
  const p = await (await portedModule('lib/season/panel.ts')).panel(conn, '2026-11-12', {
    doneKeys: new Set(), skuOf: {}, cfg: CFG, providers: [new RuleProvider()] });
  const xmas = p.rows.find((r) => r.u.occasion === 'Christmas')!;
  expect(xmas.s.part_b).toBe(2);
  expect(xmas.date_label).toBe('Fri 25 Dec 2026');
  expect(xmas.when).toBe('in 43 days');
  expect(p.undated).toContain('Hanukkah'); // Hebcal not used here → listed for checking, not guessed
});
