// Shared setup of tests/test_seasons.py: config, the offline HTTP client, the Google calendar fake, _seed(),
// _fresh_catalog(), _season_sf().
import type { DbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import type { FetchLike } from '@/lib/domain/injectables';
import type { HolidayProvider } from '@/lib/domain/season';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { insertOdoo, PDP_PLAIN, titleCase } from '../../helpers/builders';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';
import { exec, openMemoryDb, scalar, setMeta } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';

export const CFG = loadSeasonsConfig();

/** client(handler): PoliteClient("https://api.test", transport=MockTransport(handler), no sleep, no cache, no retry). */
export async function client(handler: FetchLike, base = 'https://api.test') {
  const { PoliteClient } = await portedModule('lib/fetch/polite-client.ts');
  return new PoliteClient(base, { fetch: handler, sleep: noSleep, cacheDir: null, maxRetries: 0, rateLimitLog: null });
}

/** ics(*events): an iCalendar body of all-day events. */
export function ics(...events: [date: string, summary: string][]): string {
  const body = events.map(([d, s]) => `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${d}\r\nSUMMARY:${s}\r\nEND:VEVENT\r\n`).join('');
  return `BEGIN:VCALENDAR\r\n${body}END:VCALENDAR\r\n`;
}

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
export const GOOGLE_FILES: Record<string, string> = {
  'en.usa': ics(['20271224', 'Christmas Day (substitute)'], ['20271225', 'Christmas Day'], ['20271224', 'Christmas Eve'],
    ['20271125', 'Thanksgiving Day'], ['20270704', 'Independence Day'], ['20270705', 'Independence Day (substitute)']),
  'en.judaism': ics(...range(25, 32).map((d, i) => [`202712${String(d).padStart(2, '0')}`, `Hanukkah (Day ${i + 1})`] as [string, string]),
    ['20280101', 'Hanukkah (Day 8)'], ['20270421', 'Passover Eve'], ['20270422', 'Passover (Day 1)'], ['20270423', 'Passover (Day 2)']),
  'en.islamic': ics(['20270310', 'Eid al-Fitr (tentative)'], ['20270517', 'Eid al-Adha (tentative)']),
  'en.hinduism': ics(['20271029', 'Diwali/Deepavali']),
  'en.china': ics(['20270205', 'Spring Festival Eve'], ['20270206', 'Chinese New Year']),
};

export async function googleProvider(): Promise<HolidayProvider> {
  const { GoogleCalendarProvider } = await portedModule('lib/season/holiday-providers.ts');
  return new GoogleCalendarProvider(await client((req) => {
    const key = Object.keys(GOOGLE_FILES).find((k) => req.url.includes(`/${k}%23`));
    if (!key) throw new Error(`unexpected calendar ${req.url}`);
    return textResponse(GOOGLE_FILES[key]!);
  }));
}

/** _seed(): two collections, four products (Odoo occasions), one Odoo-only SKU and one skipped configuration. */
export function seed(): DbHandle {
  const conn = openMemoryDb();
  const now = nowIso();
  for (const [h, t] of [['christmas-cards', 'Christmas Cards'], ['birthday', 'Birthday']] as const) {
    exec(conn, 'INSERT INTO collections(handle, title, last_scanned_at, members_refreshed_at) VALUES(?,?,?,?)', h, t, now, now);
  }
  const prods = [['in-coll', 'LP1', 'Christmas'], ['gap', 'LP2', 'Christmas'], ['bday-only', 'LP3', 'Christmas'], ['other', 'LP4', 'Birthday']] as const;
  for (const [h, sku, occ] of prods) {
    exec(conn, 'INSERT INTO products(handle, sku, title, price, available, variant_count, image_urls, flash_sale, ' +
      "last_seen_at) VALUES(?,?,?,19,1,1,'[]',0,?)", h, sku, titleCase(h), now);
    insertOdoo(conn, sku, 'Lovepop Card', null, 1, { sku, product_configuration: 'Lovepop Card', occasion: occ });
  }
  insertOdoo(conn, 'LP9', 'Lovepop Card', null, 1, { sku: 'LP9', occasion: 'Christmas' }); // not on the site
  insertOdoo(conn, 'SUB1', 'Subscription Pack', null, 1, { sku: 'SUB1', occasion: 'Christmas' }); // skipped configuration
  for (const [c, h, pos] of [['christmas-cards', 'in-coll', 0], ['birthday', 'bday-only', 0]] as const) {
    exec(conn, 'INSERT INTO collection_products(collection, handle, position) VALUES(?,?,?)', c, h, pos);
  }
  return conn;
}

/** The catalog index counts as fresh (no refresh request) and still includes the seeded products. */
export function freshCatalog(conn: DbHandle): void {
  setMeta(conn, 'catalog_refreshed_at', scalar(conn, 'SELECT MIN(last_seen_at) FROM products') as string);
}

/** _season_sf(paths, home): the shop answers "/" with `home`, products.json empty, bday-only 404, other PDPs plain. */
export async function seasonStorefront(paths: string[], home = '<a href="/collections/christmas-cards">Xmas</a>') {
  const shop = mockTransport((_req, url) => {
    const p = url.pathname;
    paths.push(p);
    if (p === '/') return textResponse(home);
    if (p.endsWith('/products.json')) return jsonResponse({ products: [] });
    if (p === '/products/bday-only') return statusResponse(404);
    if (p.startsWith('/products/')) return textResponse(PDP_PLAIN);
    return statusResponse(404);
  });
  const { Storefront } = await portedModule('lib/fetch/storefront.ts');
  return new Storefront(await client(shop, 'https://shop.test'));
}
