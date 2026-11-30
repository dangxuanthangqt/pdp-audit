// Constants and small helpers of Python `audit/checks/price.py` (module level). Docs: PRICING_RULES.md.

import { money } from '@/lib/checks/model';
import type { CheckProduct } from '@/lib/domain/product';
import { PyFloat, pyFloatParse, pyIntParse } from '@/lib/py-compat/py-float';
import { pyMatch, pySearch } from '@/lib/py-compat/regex-match';
import { PY_RE, pyRegex } from '@/lib/py-compat/unicode-regex';

export const PLUSHPOP_CFGS: ReadonlySet<string> = new Set(['Plushpop Card', 'Plushpop & Sentiment Card']);
export const LIGHT_MUSIC_CFGS: ReadonlySet<string> = new Set(['Light & Music Card', 'Light & Music & Sentiment Card']);
export const CARD_BOUQUET_CFGS: ReadonlySet<string> = new Set(['Bouquet & Card Bundle']);
export const SUBTYPED_PACKS: ReadonlySet<string> = new Set(['Ornament Pack', 'Light & Music Card Pack']);
export const REMOVABLE_KEY = 'slide out your character';
/** `NO_OCCASION = {"Any time", "Not Set", "Not Applicable", "", None}`. */
export const isNoOccasion = (o: unknown): boolean =>
  o === null || o === undefined || (typeof o === 'string' && ['Any time', 'Not Set', 'Not Applicable', ''].includes(o));
export const WILDCARD = '*';

/** Bundle component → card / bouquet type (bundle_prices.yaml vocabulary), by the component's Odoo configuration. */
export const CARD_BY_CONFIG: Readonly<Record<string, string>> = {
  'Lovepop Card': 'lovepop', 'Suncatcher Card': 'suncatcher', 'Plushpop Card': 'plushpop', 'HeartFelt Charm Card': 'heartfelt_charm',
};
export const BOUQUET_BY_CONFIG: Readonly<Record<string, string>> = {
  Bouquet: 'bouquet', 'Glitter Bouquet': 'glitter', 'Suncatcher Bouquet': 'suncatcher', 'Luxe Bouquet': 'luxe',
  'Light-Up Bouquet': 'light_up', 'Flower Bud Bouquet': 'flower_buds',
};
/** Title fallback (only when the components are missing). Order matters: most specific first. */
export const BOUQUET_TITLE: readonly (readonly [string, string])[] = [
  ['Luxe Bouquet', 'luxe'], ['Light[- ]Up Bouquet', 'light_up'], ['Flower Buds? Bouquet', 'flower_buds'],
  ['Glitter Bouquet', 'glitter'], ['Suncatcher Bouquet', 'suncatcher'], ['Bouquet', 'bouquet'],
];
export const CARD_TITLE: readonly (readonly [string, string])[] = [
  ['Plushpop', 'plushpop'], ['Music (?:and|&) Lights', 'music_lights'], ['Light[- ]Up', 'light_up'],
  ['HeartFelt', 'heartfelt_charm'], ['Suncatcher', 'suncatcher'], ['Pop-Up Card', 'lovepop'],
];

/** Own-key lookup on a rule mapping (`dict.get`), never an inherited Object property. */
export const own = <V>(obj: Readonly<Record<string, V>> | null | undefined, key: unknown): V | undefined =>
  obj && typeof key === 'string' && Object.hasOwn(obj, key) ? obj[key] : undefined;

/** `re.search(pattern, text, re.I)` truthiness. */
export const searchI = (pattern: string, text: string): boolean => pySearch(pyRegex(pattern, PY_RE.IGNORECASE), text) !== null;

/** `sku_number`: digits after the leading letters, or null. */
export function skuNumber(sku: string | null | undefined): number | null {
  const m = pyMatch(pyRegex('^[A-Za-z]*(\\d+)'), sku ?? '');
  return m ? pyIntParse(m.groups[0]!) : null;
}

/** `light_music_kinds`: {"music_lights", "light_up"} keywords present in the text. */
export function lightMusicKinds(text: string | null | undefined): Set<string> {
  const kinds = new Set<string>();
  if (searchI('Music (?:and|&) Lights', text ?? '')) kinds.add('music_lights');
  if (searchI('Light-Up', text ?? '')) kinds.add('light_up');
  return kinds;
}

/** `title_pack_size`: N from "N-Pack" / "N Pack" / "NPack". */
export function titlePackSize(title: string): number | null {
  const m = pySearch(pyRegex('\\b(\\d+)[- ]?Pack\\b', PY_RE.IGNORECASE), title);
  return m ? pyIntParse(m.groups[0]!) : null;
}

/** Python `isinstance(v, (int, float))` (bool is an int) → its number, else null. */
export function pyNumber(v: unknown): number | null {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof PyFloat) return v.value;
  return null;
}

/** `_num(v)`: `float(v)` when it works and is > 0, else null. */
export function positiveNum(v: unknown): number | null {
  let f = pyNumber(v);
  if (f === null && typeof v === 'string') {
    try {
      f = pyFloatParse(v);
    } catch {
      return null;
    }
  }
  return f !== null && f > 0 ? f : null;
}

export const licKey = (licensed: boolean): 'license' | 'non_license' => (licensed ? 'license' : 'non_license');
export const licLabel = (licensed: boolean): string => (licensed ? 'license' : 'non-license');

/** `site_value(prod)`: "$19" or "$19 (compare-at $24)". */
export function siteValue(prod: CheckProduct): string {
  let s = money(prod.price);
  if (prod.compare_at_price) s += ` (compare-at ${money(prod.compare_at_price)})`;
  return s;
}
