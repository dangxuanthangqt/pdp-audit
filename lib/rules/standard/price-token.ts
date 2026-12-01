// Prices in the standard model. The old files write `null` for two different situations; the model says which one:
//   not-sold = no such version exists (e.g. no licensed version of this line)
//   unknown  = a price should exist but nobody confirmed it yet (the importer's default for every old `null`)
// Both compile back to `null`, so the checkers behave exactly as before (NO_REFERENCE). An absent key stays absent.

import { z } from 'zod';

export const NOT_SOLD = 'not-sold';
export const UNKNOWN_PRICE = 'unknown';

export const NullPriceToken = z.enum([NOT_SOLD, UNKNOWN_PRICE]);

/** `{old, new}`: the price depends on the SKU age (shared/thresholds `old_sku_max`). */
export const OldNewPrice = z.strictObject({ old: z.number(), new: z.number() });

/** A rule price: a number, `{old, new}`, `not-sold` or `unknown`. */
export const PriceToken = z.union([z.number(), OldNewPrice, NullPriceToken], {
  error: 'expected a price: a number, { old, new }, "not-sold" or "unknown"',
});

/** A plain amount (packs, bundles, nesting license): a number, `not-sold` or `unknown`. */
export const AmountToken = z.union([z.number(), NullPriceToken], {
  error: 'expected a price: a number, "not-sold" or "unknown"',
});

export type NullPriceToken = z.output<typeof NullPriceToken>;
export type PriceToken = z.output<typeof PriceToken>;
export type AmountToken = z.output<typeof AmountToken>;

/** Old-file value of a price: tokens become `null`. */
export function compilePrice(token: PriceToken): number | { old: number; new: number } | null {
  if (token === NOT_SOLD || token === UNKNOWN_PRICE) return null;
  return typeof token === 'number' ? token : { old: token.old, new: token.new };
}

/** Old-file value of an amount: tokens become `null`. */
export function compileAmount(token: AmountToken): number | null {
  return typeof token === 'number' ? token : null;
}
