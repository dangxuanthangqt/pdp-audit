// Port of tests/test_bubbles.py: bubble sub-collections on collection pages (Vi 2026-11-27: audit every bubble of
// the Christmas page).
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { exec, one, setMeta, tmpPathFixture } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';

const T = 'tests/test_bubbles.py::';
const tmp = tmpPathFixture();
const bubbles = () => portedModule('lib/scan/bubbles.ts');

const PAGE = `<html><body>
<div id="shopify-section-header"><a href="/collections/birthday-cards">Birthday</a></div>
<section id="shopify-section-template--1__carousel_pinning_Nd7nH8" class="shopify-section">
  <a href="/collections/pop-up-christmas-cards"><img> Show All</a>
  <a href="https://www.lovepop.com/collections/funny-christmas-cards?sort=x"><img> <span>Funny</span></a>
  <a href="/collections/christmas-cards-for-mom"> For Mom </a>
  <a href="/collections/funny-christmas-cards">Funny again</a>
</section>
<div id="shopify-section-template--1__product-grid"><a href="/collections/vault">The Vault</a></div>
</body></html>`;

it(`[py:${T}test_parse_bubbles_reads_only_the_carousel_section]`, async () => {
  const { parseCollectionBubbles } = await portedModule('lib/fetch/html-parse.ts');
  expect(parseCollectionBubbles(PAGE, 'pop-up-christmas-cards')).toEqual([
    ['funny-christmas-cards', 'Funny'], ['christmas-cards-for-mom', 'For Mom']]);
  const empty = '<section id="shopify-section-template--1__carousel_pinning_Nd7nH8"><link href="x.css"></section>';
  expect(parseCollectionBubbles(empty, 'x')).toEqual([]);
});

/** The `conn` fixture: four collections, home-page links known. */
function conn(): DbHandle {
  const c = tmp.connect(path.join(tmp.tmpPath(), 't.db'));
  for (const [h, t, on] of [['pop-up-christmas-cards', 'Christmas Cards, Decor, & More', 1], ['funny-christmas-cards', 'Funny Christmas Cards', 0],
    ['christmas-cards-for-mom', 'Christmas Cards for Mom', 0], ['birthday-cards', 'Birthday Cards', 1]] as const) {
    exec(c, 'INSERT INTO collections(handle, title, on_site) VALUES(?,?,?)', h, t, on);
  }
  setMeta(c, 'site_links_refreshed_at', '2026-11-27T10:00:00');
  return c;
}

/** FakeSF(html=None, error=None). */
const fakeSf = (html: string | null, error?: Error) => ({
  collectionPageHtml: async (): Promise<string> => {
    if (error) throw error;
    return html!;
  },
});

function childrenYaml(): string {
  const yml = path.join(tmp.tmpPath(), 'children.yaml');
  fs.writeFileSync(yml, 'pop-up-christmas-cards:\n  - {handle: christmas-cards-for-mom, label: For Mom}\n', 'utf8');
  return yml;
}

it(`[py:${T}test_manual_list_then_page_replaces_it]`, async () => {
  const c = conn();
  const yml = childrenYaml();
  const B = await bubbles();
  const { FetchError } = await portedModule('lib/fetch/polite-client.ts');
  expect(B.applyManualChildren(c, yml)).toBe(1);
  B.markChildrenOnSite(c);
  expect(B.childrenOf(c, 'pop-up-christmas-cards').map((r) => r.child)).toEqual(['christmas-cards-for-mom']);
  expect(one(c, "SELECT on_site FROM collections WHERE handle='christmas-cards-for-mom'")!.on_site).toBe(1);
  // page unreadable (blocked): manual list kept
  expect(await B.refreshChildren(c, fakeSf(null, new FetchError('HTTP 403')), 'pop-up-christmas-cards')).toBeNull();
  // page read: what the page shows wins, and the manual file no longer applies to this parent
  expect(await B.refreshChildren(c, fakeSf(PAGE), 'pop-up-christmas-cards')).toEqual([
    ['funny-christmas-cards', 'Funny'], ['christmas-cards-for-mom', 'For Mom']]);
  expect(B.applyManualChildren(c, yml)).toBe(0);
  const rows = B.childrenOf(c, 'pop-up-christmas-cards');
  expect(rows.map((r) => [r.child, r.source])).toEqual([['funny-christmas-cards', 'page'], ['christmas-cards-for-mom', 'page']]);
  expect(one(c, "SELECT on_site FROM collections WHERE handle='funny-christmas-cards'")!.on_site).toBe(1);
  expect(B.parentsOf(c)['funny-christmas-cards']).toEqual([['pop-up-christmas-cards', 'Funny']]);
});

it(`[py:${T}test_page_without_bubbles_keeps_manual_list]`, async () => {
  const c = conn();
  const B = await bubbles();
  B.applyManualChildren(c, childrenYaml());
  expect(await B.refreshChildren(c, fakeSf('<html></html>'), 'pop-up-christmas-cards')).toEqual([]);
  expect(B.childrenOf(c, 'pop-up-christmas-cards').map((r) => r.source)).toEqual(['manual']);
});

it(`[py:${T}test_season_includes_bubbles_whatever_their_name]`, async () => {
  const c = conn();
  await (await bubbles()).refreshChildren(c, fakeSf(PAGE), 'pop-up-christmas-cards');
  const cfg = { keywords: ['christmas'] };
  exec(c, "UPDATE collections SET title='Mom Favorites' WHERE handle='christmas-cards-for-mom'");
  exec(c, "UPDATE collections SET handle='mom-favorites' WHERE handle='christmas-cards-for-mom'");
  exec(c, "UPDATE collection_children SET child='mom-favorites' WHERE child='christmas-cards-for-mom'");
  exec(c, "UPDATE collections SET on_site=1 WHERE handle='mom-favorites'");
  const handles = (await portedModule('lib/season/seasons.ts')).seasonalCollections(c, cfg).map((x) => x.handle);
  expect(handles).toContain('mom-favorites');
  expect(handles).toContain('pop-up-christmas-cards');
  expect(handles).not.toContain('birthday-cards');
});
