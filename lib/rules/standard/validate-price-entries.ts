// Checks on the price entries of the product types, against how the price checker picks an entry
// (lib/checks/price/peer-mode.ts `pack`): the FIRST pack of the configuration with the product's size and with the
// same subtype or none; the FIRST card + bouquet pair of all product types. An entry an earlier one always wins over
// is never used. Also: packs on a product type not priced by pack (never read) and prices nobody confirmed (info).
// Paths: keyedIssuePath on the product type (an entry by its natural key when unique, else by index).

import { keyedIssuePath } from '../history/keyed-issue-path';
import { CARD_BOUQUET_DUPLICATE, NULL_PRICE_UNCONFIRMED, PACK_KEY_OVERLAP, UNUSED_PACKS, type RuleIssue } from '../rule-issue';
import type { CompileProductType } from './compile-price-rules';
import { checkIssue } from './issue-severity';
import { UNKNOWN_PRICE } from './price-token';
import type { PackEntry } from './schemas-product-type-price';

const packsOf = (p: CompileProductType['product']): readonly PackEntry[] => {
  const price = p.price;
  return price && (price.method === 'pack' || price.method === 'peer_mode') ? (price.packs ?? []) : [];
};

const packLabel = (e: PackEntry): string => `size ${e.size}, ${e.subtype === undefined ? 'no subtype' : `subtype ${e.subtype}`}`;

/** Only `pack` reads packs (peer_mode packs are UNUSED_PACKS, not reported twice). */
function packOverlaps({ product: p, unit }: CompileProductType): RuleIssue[] {
  if (p.price?.method !== 'pack') return [];
  const packs = packsOf(p);
  const at = (i: number) => keyedIssuePath(p, ['price', 'packs', i]);
  const issues: RuleIssue[] = [];
  packs.forEach((later, j) => {
    const i = packs.findIndex((earlier, k) => k < j && earlier.size === later.size && (earlier.subtype === undefined || earlier.subtype === later.subtype));
    if (i < 0) return;
    const message = `never chosen: ${at(i)} (${packLabel(packs[i]!)}) comes first and matches the same products`;
    issues.push(checkIssue(PACK_KEY_OVERLAP, unit, at(j), message));
  });
  return issues;
}

/** The parts of every `unknown` price under `parts` (the keys `non_license` / `license` of a price entry). */
function unconfirmedPrices(value: unknown, parts: PropertyKey[], out: PropertyKey[][]): void {
  if (Array.isArray(value)) return value.forEach((v, i) => unconfirmedPrices(v, [...parts, i], out));
  if (value === null || typeof value !== 'object') return;
  for (const [key, v] of Object.entries(value)) {
    if (key === 'decision') continue;
    if ((key === 'non_license' || key === 'license') && v === UNKNOWN_PRICE) out.push([...parts, key]);
    else unconfirmedPrices(v, [...parts, key], out);
  }
}

/** One product type: shadowed packs, unused packs, unconfirmed prices. */
export function validatePriceEntries(pt: CompileProductType): RuleIssue[] {
  const { product: p, unit } = pt;
  const issues: RuleIssue[] = [];
  const packs = packsOf(p);
  if (packs.length && p.price?.method !== 'pack') {
    const n = packs.length;
    const message = `price method ${p.price?.method} never reads packs: ${n} pack${n === 1 ? ' is' : 's are'} never used`;
    issues.push(checkIssue(UNUSED_PACKS, unit, 'price.packs', message));
  }
  issues.push(...packOverlaps(pt));
  const unknown: PropertyKey[][] = [];
  unconfirmedPrices(p.price, ['price'], unknown);
  for (const parts of unknown) {
    issues.push(checkIssue(NULL_PRICE_UNCONFIRMED, unit, keyedIssuePath(p, parts), 'price not confirmed yet (unknown): the checks give NO_REFERENCE'));
  }
  return issues;
}

/** Card + bouquet pairs over all product types in compile order: a pair priced again is never used. */
export function validateCardBouquets(profiles: readonly CompileProductType[]): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const first = new Map<string, { unit: string; path: string }>();
  for (const { product: p, unit } of profiles) {
    if (p.price?.method !== 'pack') continue;
    (p.price.card_bouquet_bundles ?? []).forEach((b, j) => {
      const path = keyedIssuePath(p, ['price', 'card_bouquet_bundles', j]);
      const key = JSON.stringify([b.card, b.bouquet]);
      const earlier = first.get(key);
      if (!earlier) return void first.set(key, { unit, path });
      const message = `card ${JSON.stringify(b.card)} + bouquet ${JSON.stringify(b.bouquet)} is already priced at ${earlier.unit} › ${earlier.path}; the checks never use this entry`;
      issues.push(checkIssue(CARD_BOUQUET_DUPLICATE, unit, path, message, earlier.unit === unit ? [] : [earlier.unit]));
    });
  }
  return issues;
}
