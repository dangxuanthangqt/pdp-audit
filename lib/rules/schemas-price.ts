// Schemas for rules/retail_prices.yaml and rules/bundle_prices.yaml (docs/business-rules/PRICING_RULES.md).
// Keys mirror the YAML exactly (snake_case), because the price checker reads them as Python does.
// Objects are strict: a misspelt key (`non_lisence`) fails at load instead of silently becoming "no price".

import { z } from 'zod';
import { MANUAL, NO_REFERENCE } from '@/lib/checks/model';

/** A price, or `{old, new}` when it depends on SKU age (settings.old_sku_max). */
export const PriceValue = z.union([z.number(), z.strictObject({ old: z.number(), new: z.number() })]);

/** `{non_license, license}`; null or absent = no such version (NO_REFERENCE). */
export const LicensePrices = z.strictObject({
  non_license: PriceValue.nullable().optional(),
  license: PriceValue.nullable().optional(),
});

// YAML `{}` has no keys to tell it is int-keyed, so the loader returns a plain object: accept it as an empty Map (Python {}).
const intKeyed = <T extends z.ZodType>(v: T) =>
  z.preprocess((x) => (x !== null && typeof x === 'object' && !(x instanceof Map) && Object.keys(x).length === 0 ? new Map() : x), z.map(z.number().int(), v));

export const TitleVariant = z.strictObject({ keyword: z.string().min(1), name: z.string().min(1), prices: LicensePrices });

export const ConfigurationRule = z.strictObject({
  prices: LicensePrices.optional(),
  single_item: z.boolean().optional(),
  title_variants: z.array(TitleVariant).optional(),
  /** price -> note: a price above the rule that may be legitimate → MANUAL instead of FAIL. */
  manual_prices: z
    .strictObject({ non_license: intKeyed(z.string()).optional(), license: intKeyed(z.string()).optional() })
    .optional(),
  variants: z.record(z.string(), LicensePrices).optional(),
  method: z.enum(['mode', 'skip', 'nesting', 'wreath_age', 'pack']).optional(),
  /** method nesting: allowed prices. */
  allowed: z.strictObject({ non_license: z.array(z.number()), license: z.number().nullable() }).optional(),
  by_pack_size: intKeyed(LicensePrices).optional(),
  by_variant_keyword: z.record(z.string(), LicensePrices).optional(),
  fixed_by_pack_size: intKeyed(LicensePrices).optional(),
});

export const TitleEdgeCase = z.strictObject({
  keyword: z.string().min(1),
  status: z.enum([MANUAL, NO_REFERENCE]).optional(), // Python: ec.get("status", MANUAL)
  reason: z.string().min(1),
});

export const RetailPricesFile = z.strictObject({
  configurations: z.record(z.string(), ConfigurationRule),
  title_edge_cases: z.array(TitleEdgeCase).nullable().optional(),
});

export const PackPrice = z.strictObject({
  name: z.string().min(1),
  configuration: z.string().min(1),
  subtype: z.string().optional(),
  size: z.number().int().positive(),
  license: z.number().nullable(),
  non_license: z.number().nullable(),
});

export const CardBouquetPrice = z.strictObject({
  name: z.string().min(1),
  card: z.string().min(1),
  bouquet: z.string().min(1),
  license: z.number().nullable(),
  non_license: z.number().nullable(),
});

export const BundlePricesFile = z.strictObject({
  packs: z.array(PackPrice).optional(),
  card_bouquet_bundles: z.array(CardBouquetPrice).optional(),
});

export type PriceValue = z.output<typeof PriceValue>;
export type LicensePrices = z.output<typeof LicensePrices>;
export type ConfigurationRule = z.output<typeof ConfigurationRule>;
export type TitleEdgeCase = z.output<typeof TitleEdgeCase>;
export type RetailPricesFile = z.output<typeof RetailPricesFile>;
export type BundlePricesFile = z.output<typeof BundlePricesFile>;
export type PackPrice = z.output<typeof PackPrice>;
export type CardBouquetPrice = z.output<typeof CardBouquetPrice>;
/** retail_prices.yaml `configurations`: Product Configuration -> rule. */
export type RetailRules = RetailPricesFile['configurations'];
