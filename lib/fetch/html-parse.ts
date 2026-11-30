// Parsing of storefront HTML: PDP (metafields, Flash Sale badge, Personalize button), collection page (Constructor grid
// config, bubble carousel, collection links) and Constructor results (Python `audit/fetch/parse.py`, second half,
// and `data.site_link_handles`). Parser: cheerio on parse5, the spec-compliant tree builder, like Lexbor.

import { load } from 'cheerio';
import type { Cheerio, CheerioAPI } from 'cheerio';
import type { AnyNode } from 'domhandler';
import { pyStr } from '@/lib/py-compat/py-repr';
import { pySearch, pySub } from '@/lib/py-compat/regex-match';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { pyRegex } from '@/lib/py-compat/unicode-regex';
import type { ConstructorItem } from './constructor';

const parse = (html: string): CheerioAPI => load(html);
const WHITESPACE_RUN = pyRegex('\\s+');
const collapse = (s: string): string => pyStrip(pySub(WHITESPACE_RUN, ' ', s));

export interface ParsedPdp {
  metafields: Record<string, unknown>;
  metafields_found: boolean;
  personalize: boolean;
  flash_sale: boolean;
  flash_sale_badge_text: string | null;
  flash_sale_metafield: string | null;
}

/** The theme's main product section (id ends with `__main`); falls back to the whole document. */
function mainSection($: CheerioAPI): Cheerio<AnyNode> {
  const sections = $('[id^="shopify-section-"]').toArray();
  const main = sections.find((s) => ($(s).attr('id') ?? '').endsWith('__main'));
  return main ? $(main) : $.root();
}

/** The metafields JSON of `script#ProductMetafields`; unreadable JSON means no metafields (Python: JSONDecodeError). */
function readMetafields(script: string): Record<string, unknown> {
  let data: unknown;
  try {
    data = JSON.parse(script || '{}');
  } catch {
    return {};
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('ProductMetafields JSON is not an object'); // Python: AttributeError, the caller records html_error
  }
  const m = (data as Record<string, unknown>).metafields;
  return m !== null && typeof m === 'object' && !Array.isArray(m) && Object.keys(m).length ? (m as Record<string, unknown>) : {};
}

/**
 * The product metafields JSON and whether the Flash Sale badge is shown on the PDP. The badge is `.flash-sale-badge`;
 * only the main product section is searched, so badges of other products (recommendations) are not picked up.
 * "Personalize (+$5)" = `<personalize-button>` = the product ships with the slide-out note (Vi, 2026-11-26).
 */
export function parsePdpHtml(html: string): ParsedPdp {
  const $ = parse(html);
  const node = $('script#ProductMetafields').first();
  const found = node.length > 0;
  const metafields = found ? readMetafields(node.text()) : {};
  const main = mainSection($);
  const badges = main.find('.flash-sale-badge');
  const badgeText = pyStrip(badges.toArray().map((n) => collapse($(n).text())).join(' '));
  const meta = metafields.flash_sale_badge;
  return {
    metafields,
    metafields_found: found,
    personalize: main.find('personalize-button').length > 0,
    flash_sale: badges.length > 0,
    flash_sale_badge_text: badgeText || null,
    flash_sale_metafield: meta === undefined || meta === null || meta === '' || meta === '-' ? null : pyStr(meta),
  };
}

export interface GridConfig {
  constructor_id: string | null;
  enabled: boolean;
  key: string | null;
}

const GRID_KEY = pyRegex('constructorKey\\s*:\\s*"(key_[A-Za-z0-9]+)"');

/** Which Constructor collection renders this collection page's grid (`constructor_id` null = no Constructor grid). */
export function parseCollectionGridConfig(html: string): GridConfig {
  const node = parse(html)('collection-controller').first();
  const attr = (name: string): string => pyStrip(node.attr(name) ?? '');
  return {
    constructor_id: node.length ? attr('data-constructor-collection-id') || null : null,
    enabled: node.length > 0 && attr('data-constructor-collection-enable').toLowerCase() === 'true',
    key: pySearch(GRID_KEY, html)?.groups[0] ?? null,
  };
}

/** Product handle of a Constructor browse result (from its /products/<handle> URL). */
export function constructorHandle(item: ConstructorItem): string | null {
  const url = item.data?.url;
  return typeof url === 'string' ? (/\/products\/([^/?#]+)/.exec(url)?.[1] ?? null) : null;
}

/**
 * The round "bubble" links at the top of a collection page (sub-collections), in page order: [handle, label]. The theme
 * renders them in the `…__carousel_pinning…` section. The page's own handle ("Show All") is left out. Only that
 * section is read, so menu/footer links never count.
 */
export function parseCollectionBubbles(html: string, ownHandle: string | null = null): [handle: string, label: string][] {
  const $ = parse(html);
  const out: [string, string][] = [];
  const seen = new Set(ownHandle ? [ownHandle.toLowerCase()] : []);
  for (const section of $('[id^="shopify-section-"]').toArray()) {
    if (!($(section).attr('id') ?? '').includes('carousel_pinning')) continue;
    for (const a of $(section).find('a[href]').toArray()) {
      const handle = /\/collections\/([A-Za-z0-9\-_]+)/.exec($(a).attr('href') ?? '')?.[1]?.toLowerCase();
      if (!handle || seen.has(handle)) continue;
      seen.add(handle);
      out.push([handle, collapse($(a).text())]);
    }
  }
  return out;
}

const COLLECTION_LINK = /href="(?:https?:\/\/(?:www\.)?lovepop\.com)?\/collections\/([A-Za-z0-9\-_]+)\/?(?:[?#][^"]*)?"/g;

/** Collection handles linked from a page (menu, footer, page body), lower-cased. */
export function siteLinkHandles(html: string): Set<string> {
  return new Set([...html.matchAll(COLLECTION_LINK)].map((m) => m[1]!.toLowerCase()));
}
