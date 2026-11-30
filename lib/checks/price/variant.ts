// Sub-type detection for the main price (Python `PriceChecker._variant`, `_plushpop_variant`, `_light_music_variant`,
// `_ornament_variant`, `_pack_size`, `_advent_kind`). Each returns (value, basis line, problem); a problem → MANUAL.

import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { pyRepr, pyStr } from '@/lib/py-compat/py-repr';
import { plushpopRemovableOdoo, type PriceCore } from './price-core';
import { LIGHT_MUSIC_CFGS, lightMusicKinds, PLUSHPOP_CFGS, pyNumber, REMOVABLE_KEY, searchI, titlePackSize } from './price-text';

export type Detected<T> = readonly [value: T | null, basis: string, problem: string | null];

function plushpopVariant(c: PriceCore, prod: CheckProduct, odoo: OdooProduct): Detected<string> {
  const rem = plushpopRemovableOdoo(c, odoo);
  if (rem !== null) {
    return [rem ? 'removable' : 'standard', `Subtype: Odoo product type '${rem ? 'Removable Plushpop Card' : 'Plushpop Card'}'`, null];
  }
  const desc = (prod.description_text || '').toLowerCase().includes(REMOVABLE_KEY);
  return [desc ? 'removable' : 'standard', `Subtype: description ${desc ? 'has' : 'lacks'} 'Slide out your character…' (Odoo type missing)`, null];
}

function lightMusicVariant(prod: CheckProduct, cfg: string): Detected<string> {
  let kinds = lightMusicKinds(prod.title);
  let where = 'title';
  if (!kinds.size && cfg === 'Light & Music & Sentiment Card') {
    kinds = lightMusicKinds(prod.description_text);
    where = 'description';
  }
  if (kinds.size === 1) {
    const k = [...kinds][0]!;
    return [k, `Subtype: '${k === 'music_lights' ? 'Music and Lights' : 'Light-Up'}' in ${where}`, null];
  }
  if (kinds.size > 1) {
    return [null, `Subtype: both 'Light-Up' and 'Music and Lights' in ${where}`, `Light & Music type ambiguous: both keywords in the ${where}`];
  }
  return [null, "Subtype: no 'Light-Up' / 'Music and Lights' keyword",
    "Light & Music type not identifiable (no 'Light-Up' or 'Music and Lights' in the title" +
      (cfg === 'Light & Music & Sentiment Card' ? ' or description)' : ')')];
}

function ornamentVariant(prod: CheckProduct, odoo: OdooProduct): Detected<string> {
  const title = prod.title || '';
  const titleKind = searchI('Metal Ornament', title) ? 'metal'
    : searchI('Slicegami Ornament', title) ? 'slicegami'
      : searchI('Classic Ornament', title) ? 'classic' : null;
  const ptype = odoo.product_type;
  const odooKind = ptype === 'Metal Ornament Card' ? 'metal' : ptype === 'Ornament' ? 'paper' : null;
  const basis = `Subtype: Odoo product type '${pyStr(ptype ?? null)}', title says ${titleKind || 'no type'}`;
  if ((odooKind === 'metal' && (titleKind === 'slicegami' || titleKind === 'classic')) || (odooKind === 'paper' && titleKind === 'metal')) {
    return [null, basis, `Ornament type disagrees: Odoo product type '${pyStr(ptype ?? null)}', title says ${titleKind}`];
  }
  if (titleKind) return [titleKind, basis, null];
  if (odooKind === 'metal') return ['metal', basis, null];
  return [null, basis, 'Ornament type not identifiable'];
}

/** `_variant(prod, odoo, cfg)`. */
export function variantOf(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string): Detected<string> {
  if (PLUSHPOP_CFGS.has(cfg)) return plushpopVariant(c, prod, odoo);
  if (LIGHT_MUSIC_CFGS.has(cfg)) return lightMusicVariant(prod, cfg);
  if (cfg === 'Ornament Card') return ornamentVariant(prod, odoo);
  return [null, '', `No subtype rule for configuration '${cfg}'`];
}

/** `_pack_size`: Odoo lp_unit_sku first, then the title; Stickerpop without a size is a single. */
export function packSize(prod: CheckProduct, odoo: OdooProduct, cfg: string | null): Detected<number> {
  const raw = pyNumber(odoo.unit_count);
  const units = raw !== null && raw > 0 ? Math.trunc(raw) : null;
  const tsize = titlePackSize(prod.title || '');
  if (units && tsize && units !== tsize) {
    return [null, `Size: Odoo lp_unit_sku ${units}, title ${tsize}`, `Pack size unclear: Odoo lp_unit_sku = ${units}, title says ${tsize}-Pack`];
  }
  if (units) return [units, `Size: ${units} (Odoo lp_unit_sku)`, null];
  if (tsize) return [tsize, `Size: ${tsize} (title)`, null];
  if (cfg === 'Stickerpop') return [1, 'Size: single (no pack size in title)', null];
  return [null, 'Size: not found', 'Pack size not identifiable (no Odoo lp_unit_sku, none in title)'];
}

/** `_advent_kind`: '12_day', '24_day' or 'suncatcher' from the title. */
export function adventKind(prod: CheckProduct): Detected<string> {
  const title = prod.title || '';
  const kinds: string[] = [];
  if (searchI('\\b12[- ]Days?\\b', title)) kinds.push('12_day');
  if (searchI('\\b24[- ]Days?\\b', title)) kinds.push('24_day');
  if (searchI('Suncatcher', title)) kinds.push('suncatcher');
  if (kinds.length === 1) return [kinds[0]!, `Variant: '${kinds[0]}' keyword in title`, null];
  if (kinds.length) return [null, `Variant: several keywords ${pyRepr(kinds)}`, `Advent type ambiguous: ${kinds.join(', ')} in title`];
  return [null, 'Variant: none', "Advent type not identifiable (no '12 Day', '24 Day' or 'Suncatcher' in the title)"];
}
