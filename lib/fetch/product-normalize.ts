// Storefront JSON -> our product record (Python `audit/fetch/parse.py`, `normalize_product` / `normalize_product_js`).
// The external JSON is validated at the boundary (Zod); the loose schemas accept anything Shopify may omit.

import { z } from 'zod';
import type { ProductRecord } from '@/lib/domain/product';
import { pyFloatParse } from '@/lib/py-compat/py-float';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { parseDescription } from './description-parse';
import type { ParsedDescription } from './description-parse';

export type NormalizedProduct = Partial<Omit<ProductRecord, 'odoo'>> & { handle: string };

const money = z.union([z.string(), z.number()]).nullish();
const Variant = z.looseObject({ sku: z.string().nullish(), price: money, compare_at_price: money, available: z.unknown().optional() });
const base = {
  id: z.number().nullish(),
  handle: z.string(),
  title: z.string().nullish(),
  tags: z.array(z.string()).nullish(),
  variants: z.array(Variant).nullish(),
};
const ProductJson = z.looseObject({
  ...base,
  body_html: z.string().nullish(),
  product_type: z.string().nullish(),
  updated_at: z.string().nullish(),
  images: z.array(z.looseObject({ src: z.string().nullish() })).nullish(),
});
const ProductJs = z.looseObject({
  ...base,
  description: z.string().nullish(),
  type: z.string().nullish(),
  images: z.array(z.string().nullish()).nullish(),
});

/** Python truthiness for the one field Shopify may send as bool, 0/1 or text. */
const truthy = (v: unknown): boolean => !(v === undefined || v === null || v === false || v === 0 || v === '');

/** Storefront JSON prices are strings like "19.00"; "0.00" or empty means no price. */
function toMoney(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const v = typeof value === 'number' ? value : pyFloatParse(value);
  return v > 0 ? v : null;
}

/** `.js` prices are cents (numbers); a string is read like products.json. */
const cents = (x: string | number | null | undefined): number | null => (typeof x === 'number' ? toMoney(x / 100) : toMoney(x));

const parseOrThrow = <T>(schema: z.ZodType<T>, p: unknown, what: string): T => {
  const r = schema.safeParse(p);
  if (!r.success) throw new TypeError(`Unexpected ${what} JSON: ${r.error.message}`);
  return r.data;
};

function common(p: z.infer<z.ZodObject<typeof base>>, description: string | null | undefined, desc: ParsedDescription) {
  const variants = p.variants ?? [];
  const v = variants[0];
  return {
    handle: p.handle,
    shopify_id: p.id ?? null,
    sku: pyStrip(v?.sku ?? '') || null,
    title: p.title || '',
    available: truthy(v?.available),
    variant_count: variants.length,
    tags: p.tags ?? [],
    description_html: description || '',
    ...desc,
  };
}

/** Map a /products.json product to our product record (storefront JSON fields only). */
export function normalizeProduct(p: Record<string, unknown> & { handle: string }): NormalizedProduct {
  const j = parseOrThrow(ProductJson, p, 'product');
  const v = j.variants?.[0];
  return {
    ...common(j, j.body_html, parseDescription(j.body_html)),
    price: toMoney(v?.price),
    compare_at_price: toMoney(v?.compare_at_price),
    product_type: j.product_type ?? null,
    image_urls: (j.images ?? []).map((img) => img.src).filter((src): src is string => !!src),
    shopify_updated_at: j.updated_at ?? null,
  };
}

const https = (url: string): string => (url.startsWith('//') ? `https:${url}` : url);

/**
 * Map a /products/<handle>.js product (prices in cents, protocol-relative image URLs) to the same record. Used for
 * products on the live grid that are not in the Shopify collection JSON.
 */
export function normalizeProductJs(p: Record<string, unknown>): NormalizedProduct {
  const j = parseOrThrow(ProductJs, p, 'product .js');
  const v = j.variants?.[0];
  return {
    ...common(j, j.description, parseDescription(j.description)),
    price: cents(v?.price),
    compare_at_price: cents(v?.compare_at_price),
    product_type: j.type ?? null,
    image_urls: (j.images ?? []).filter((u): u is string => !!u).map(https),
    shopify_updated_at: null, // not in .js; the stored value is kept
  };
}
