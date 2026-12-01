// The `price` part of a product type. The old retail file mixed shapes (a configuration had `prices`, or `variants`,
// or `method: mode`, …); the model names the price method once, and each method takes exactly the fields of its row in
// the shape survey (phase 02). Integer-keyed maps of the old file (`by_pack_size`, `fixed_by_pack_size`,
// `manual_prices`) are ordered lists here, so every entry can carry its own `decision` and has a natural key
// (`size`, `license` + `price`). Value constraints mirror the old schemas (lib/rules/schemas-price.ts): the model must
// accept every file the Python tool accepts.

import { z } from 'zod';
import { Decision } from '../decision-schema';
import { AmountToken, PriceToken } from './price-token';
import { MapKey } from './schemas-map-key';

export const PRICE_METHODS = ['fixed', 'variants', 'wreath_age', 'nesting', 'peer_mode', 'by_pack_size', 'by_variant_keyword', 'pack'] as const;

/** `{non_license, license}`; an absent key stays absent in the old file. */
export const LicensePrices = z.strictObject({
  non_license: PriceToken.optional(),
  license: PriceToken.optional(),
  decision: Decision.optional(),
});

/** A title keyword that selects another price (Gilded Gold, Grand Bouquet). */
export const TitleVariant = z.strictObject({
  keyword: z.string().min(1),
  name: z.string().min(1),
  prices: LicensePrices,
  decision: Decision.optional(),
});

/** A price above the rule that may be legitimate → MANUAL instead of FAIL. Natural key: `license` + `price`. */
export const ManualPrice = z.strictObject({
  license: z.enum(['non_license', 'license']),
  price: z.number().int(),
  note: z.string(),
  decision: Decision.optional(),
});

/** Prices of one pack size (`by_pack_size`, `fixed_by_pack_size`). Natural key: `size`. */
export const SizedPrices = z.strictObject({
  size: z.number().int(),
  non_license: PriceToken.optional(),
  license: PriceToken.optional(),
  decision: Decision.optional(),
});

/** A fixed pack price of this product type (old bundle_prices.yaml `packs`, `configuration` = the product type). */
export const PackEntry = z.strictObject({
  name: z.string().min(1),
  subtype: z.string().optional(),
  size: z.number().int().positive(),
  non_license: AmountToken,
  license: AmountToken,
  decision: Decision.optional(),
});

/** Card + bouquet bundle price (old bundle_prices.yaml `card_bouquet_bundles`). Natural key: `card` + `bouquet`. */
export const CardBouquetBundle = z.strictObject({
  name: z.string().min(1),
  card: z.string().min(1),
  bouquet: z.string().min(1),
  non_license: AmountToken,
  license: AmountToken,
  decision: Decision.optional(),
});

const NestingAllowed = z.strictObject({
  non_license: z.array(z.number()),
  license: AmountToken,
  decision: Decision.optional(),
});

const method = <M extends (typeof PRICE_METHODS)[number], S extends z.ZodRawShape>(name: M, shape: S) =>
  z.strictObject({ method: z.literal(name), ...shape, decision: Decision.optional() });

export const ProductTypePrice = z.discriminatedUnion('method', [
  method('fixed', {
    prices: LicensePrices,
    /** The price is for one item: an Odoo unit count > 1 makes the product an edge-case pack (MANUAL). */
    single_item: z.boolean().optional(),
    title_variants: z.array(TitleVariant).optional(),
    manual_prices: z.array(ManualPrice).optional(),
  }),
  /** The price depends on a sub-type (standard/removable, light_up/music_lights, metal/slicegami/classic). */
  method('variants', { variants: z.record(MapKey, LicensePrices) }),
  /** The SKU number against shared/thresholds `wreath_new_min` picks new or old. */
  method('wreath_age', { variants: z.strictObject({ new: LicensePrices, old: LicensePrices }) }),
  method('nesting', { allowed: NestingAllowed }),
  /** No fixed price: the most common price of the peer group (old `method: mode`). */
  method('peer_mode', { fixed_by_pack_size: z.array(SizedPrices).optional(), packs: z.array(PackEntry).optional() }),
  method('by_pack_size', { by_pack_size: z.array(SizedPrices) }),
  method('by_variant_keyword', { by_variant_keyword: z.record(MapKey, LicensePrices) }),
  /** Fixed price when a pack/bundle entry matches, else the peer mode. */
  method('pack', { packs: z.array(PackEntry).optional(), card_bouquet_bundles: z.array(CardBouquetBundle).optional() }),
]);

export type PriceMethod = (typeof PRICE_METHODS)[number];
export type LicensePrices = z.output<typeof LicensePrices>;
export type SizedPrices = z.output<typeof SizedPrices>;
export type ManualPrice = z.output<typeof ManualPrice>;
export type PackEntry = z.output<typeof PackEntry>;
export type CardBouquetBundle = z.output<typeof CardBouquetBundle>;
export type ProductTypePrice = z.output<typeof ProductTypePrice>;
