// Bundle / pack sub-types and the peer-group key (Python `PriceChecker.bundle_parts`, `pack_subtype`, `peer_key`).

import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { pySearch } from '@/lib/py-compat/regex-match';
import { PY_RE, pyRegex } from '@/lib/py-compat/unicode-regex';
import { licenseName } from '@/lib/sources/odoo-fields';
import type { PeerKey } from './peer-index';
import { designComponents, type PriceCore } from './price-core';
import {
  BOUQUET_BY_CONFIG, BOUQUET_TITLE, CARD_BOUQUET_CFGS, CARD_BY_CONFIG, CARD_TITLE, lightMusicKinds, own, searchI, SUBTYPED_PACKS,
} from './price-text';
import { packSize } from './variant';

const single = (kinds: ReadonlySet<string>): string | null => (kinds.size === 1 ? [...kinds][0]! : null);

/** (card type, bouquet type, basis) of a card & bouquet bundle: Odoo components first, then title keywords. */
export function bundleParts(c: PriceCore, prod: CheckProduct, odoo: OdooProduct): [string | null, string | null, string] {
  let card: string | null = null;
  let bouquet: string | null = null;
  const comps = designComponents(c, odoo);
  if (comps.length) {
    for (const x of comps) {
      const ccfg = x.product_configuration;
      const asBouquet = own(BOUQUET_BY_CONFIG, ccfg);
      if (asBouquet !== undefined) bouquet = asBouquet;
      else if (ccfg === 'Light & Music Card') card = single(lightMusicKinds(x.front_end_name));
      else if (ccfg === 'Plushpop Card') card = x.product_type === 'Removable Plushpop Card' ? 'plushpop_removable' : 'plushpop';
      else if (own(CARD_BY_CONFIG, ccfg) !== undefined) card = own(CARD_BY_CONFIG, ccfg)!;
    }
    if (card && bouquet) {
      return [card, bouquet, `Bundle: ${card} + ${bouquet} (Odoo components ${comps.map((x) => String(x.sku)).join(', ')})`];
    }
  }
  const title = prod.title || '';
  let cardPart = title;
  for (const [pat, kind] of BOUQUET_TITLE) {
    const m = pySearch(pyRegex(pat, PY_RE.IGNORECASE), title);
    if (m) {
      bouquet = kind;
      cardPart = title.slice(0, m.index);
      break;
    }
  }
  for (const [pat, kind] of CARD_TITLE) {
    if (searchI(pat, cardPart)) {
      card = kind;
      break;
    }
  }
  if (card && bouquet) return [card, bouquet, `Bundle: ${card} + ${bouquet} (title keywords; no Odoo components)`];
  return [null, null, 'Bundle components unknown'];
}

/** Sub-type of the two sub-typed packs (music_lights / light_up, metal / slicegami / classic), or null. */
export function packSubtype(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string | null): string | null {
  if (cfg === 'Light & Music Card Pack') {
    let kinds = new Set<string>();
    for (const x of designComponents(c, odoo)) for (const k of lightMusicKinds(x.front_end_name)) kinds.add(k);
    if (!kinds.size) kinds = lightMusicKinds(prod.title);
    return single(kinds);
  }
  if (cfg === 'Ornament Pack') {
    const title = prod.title || '';
    const kinds = new Set<string>();
    for (const [pat, k] of [['Metal Ornament', 'metal'], ['Slicegami', 'slicegami'], ['Classic Ornament', 'classic']] as const) {
      if (searchI(pat, title)) kinds.add(k);
    }
    if (!kinds.size) {
      for (const x of designComponents(c, odoo)) {
        const t = x.front_end_name || '';
        if (x.product_type === 'Metal Ornament Card' || t.includes('Metal Ornament')) kinds.add('metal');
        else if (t.includes('Slicegami')) kinds.add('slicegami');
        else if (t.includes('Classic Ornament')) kinds.add('classic');
      }
    }
    return single(kinds);
  }
  return null;
}

/** Group key for peer-mode configurations, or null when the product does not take part. */
export function peerKey(c: PriceCore, prod: CheckProduct, odoo: OdooProduct): PeerKey | null {
  const cfg = odoo.product_configuration ?? null;
  const rule = own(c.retail, cfg);
  if (rule?.method !== 'mode' && rule?.method !== 'pack') return null;
  const [size, , problem] = packSize(prod, odoo, cfg);
  if (problem) return null;
  let sub: string | null = null;
  if (CARD_BOUQUET_CFGS.has(cfg!)) {
    const [card, bouquet] = bundleParts(c, prod, odoo);
    sub = card && bouquet ? `${card} + ${bouquet}` : null;
  } else if (SUBTYPED_PACKS.has(cfg!)) {
    sub = packSubtype(c, prod, odoo, cfg);
    if (sub === null) return null;
  }
  return [cfg!, sub, size, licenseName(odoo) !== null];
}
