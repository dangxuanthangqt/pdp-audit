// A product type ("hồ sơ"): every rule of one Odoo Product Configuration in one editable unit
// (`product-types/<slug>`, one database row in phase 03). It replaces the configuration's entries spread over
// retail_prices, bundle_prices, naming_rules and description_rules; the compiler rebuilds those exactly.

import { z } from 'zod';
import { Decision } from '../decision-schema';
import { productTypeSlug } from './product-type-slug';
import { ProductTypePrice } from './schemas-product-type-price';

/** Display group on the rules page (phase 07); the checkers never read it. */
export const PRODUCT_TYPE_GROUPS = ['card', 'sentiment-set', 'floral', 'sized', 'pack-bundle', 'not-audited', 'ungrouped'] as const;

/**
 * Cover/Inside lines in the description (check D2). `auto` (default, also when `description` is absent) lets the code
 * decide ("single card"); the others put the configuration in one old list:
 * exempt → cover_inside_exempt, old_exempt → cover_inside_old_exempt, front → front_required,
 * required → cover_inside_extra.
 */
export const COVER_INSIDE = ['auto', 'exempt', 'old_exempt', 'front', 'required'] as const;

/** Accepted titles: own `patterns`, a shared `pattern_set` (shared/naming), or `rule: pass_all` (no name rule). */
export const ProductTypeName = z
  .strictObject({
    patterns: z.array(z.string().min(1)).min(1).optional(),
    pattern_set: z.string().min(1).optional(),
    rule: z.literal('pass_all').optional(),
    note: z.string().optional(),
    decision: Decision.optional(),
  })
  .superRefine((n, ctx) => {
    const set = [n.patterns, n.pattern_set, n.rule].filter((x) => x !== undefined).length;
    if (set !== 1) ctx.addIssue({ code: 'custom', message: 'exactly one of patterns, pattern_set or rule is required' });
  });

export const ProductTypeDescription = z.strictObject({
  cover_inside: z.enum(COVER_INSIDE),
  decision: Decision.optional(),
});

export const ProductType = z
  .strictObject({
    /** Exact Odoo Product Configuration value (`x_taxonomy_product_line`). */
    configuration: z.string().min(1),
    group: z.enum(PRODUCT_TYPE_GROUPS),
    /** false = not audited: no price and no name entry; compiles to `method: skip` and `rule: skip`. */
    audited: z.boolean(),
    price: ProductTypePrice.optional(),
    name: ProductTypeName.optional(),
    description: ProductTypeDescription.optional(),
    notes: z.array(z.string()).optional(),
    decision: Decision.optional(),
  })
  .superRefine((p, ctx) => {
    if (!productTypeSlug(p.configuration)) {
      ctx.addIssue({ code: 'custom', path: ['configuration'], message: 'needs at least one letter or digit (it names the unit)' });
    }
    if (p.audited) return;
    for (const key of ['price', 'name'] as const) {
      if (p[key] !== undefined) ctx.addIssue({ code: 'custom', path: [key], message: `a product type that is not audited has no ${key}` });
    }
  });

export type ProductTypeGroup = (typeof PRODUCT_TYPE_GROUPS)[number];
export type CoverInside = (typeof COVER_INSIDE)[number];
export type ProductTypeName = z.output<typeof ProductTypeName>;
export type ProductType = z.output<typeof ProductType>;
