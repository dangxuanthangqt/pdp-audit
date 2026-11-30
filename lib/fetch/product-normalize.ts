// Storefront JSON -> our product record (Python `audit/fetch/parse.py`, `normalize_product` / `normalize_product_js`).
// The external JSON is validated at the boundary (Zod); the loose schemas accept anything Shopify may omit.

import { z } from 'zod';
import type { ProductRecord } from '@/lib/domain/product';
import { pyFloatParse } from '@/lib/py-compat/py-float';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { parseDescription } from './description-parse';
import { UnexpectedShape } from './http-errors';
import type { ParsedDescription } from './description-parse';

export type NormalizedProduct = Partial<Omit<ProductRecord, 'odoo'>> & { handle: string };

/** Python `p.get(k) or default`: None, False, 0 and "" all mean "empty". */
const falsyAsEmpty = (v: unknown): unknown => (v === false || v === 0 || v === '' ? undefined : v);
const orEmpty = <T extends z.ZodType>(schema: T) => z.preprocess(falsyAsEmpty, schema.nullish());

/** Shopify ids are integers; a numeric text (GraphQL style) is read as the number, anything else means "no id". */
const toShopifyId = (v: unknown): number | null => {
  const n = typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : v;
  return typeof n === 'number' && Number.isSafeInteger(n) ? n : null;
};

/**
 * `p.get("tags") or []`. An array keeps its strings (numbers become text, null and objects are dropped); the older
 * Shopify format is one comma-separated text. Any other shape is left alone and fails validation.
 */
const toTags = (v: unknown): unknown => {
  const raw = falsyAsEmpty(v);
  if (raw === undefined || raw === null) return [];
  if (typeof raw === 'string') return raw.split(',').map((t) => pyStrip(t)).filter(Boolean);
  if (!Array.isArray(raw)) return raw;
  return raw.filter((t) => typeof t === 'string' || typeof t === 'number').map(String);
};

const money = z.union([z.string(), z.number()]).nullish();
const Variant = z.looseObject({ sku: z.string().nullish(), price: money, compare_at_price: money, available: z.unknown().optional() });
const base = {
  id: z.unknown().optional().transform(toShopifyId),
  handle: z.string(),
  title: z.string().nullish(),
  tags: z.preprocess(toTags, z.array(z.string())),
  variants: orEmpty(z.array(Variant)),
};
const ProductJson = z.looseObject({
  ...base,
  body_html: z.string().nullish(),
  product_type: z.string().nullish(),
  updated_at: z.string().nullish(),
  images: orEmpty(z.array(z.looseObject({ src: z.string().nullish() }))),
});
const ProductJs = z.looseObject({
  ...base,
  description: z.string().nullish(),
  type: z.string().nullish(),
  images: orEmpty(z.array(z.string().nullish())),
});

/** Python truthiness for the one field Shopify may send as bool, 0/1 or text. */
const truthy = (v: unknown): boolean => !(v === undefined || v === null || v === false || v === 0 || v === '');

/** Storefront JSON prices are strings like "19.00"; "0.00" or empty means no price. */
function toMoney(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  let v: number;
  try {
    v = typeof value === 'number' ? value : pyFloatParse(value);
  } catch {
    throw new UnexpectedShape('Unexpected price in product JSON: could not convert string to float'); // Python ValueError, caught with FetchError
  }
  return v > 0 ? v : null;
}

/** `.js` prices are cents (numbers); a string is read like products.json. */
const cents = (x: string | number | null | undefined): number | null => (typeof x === 'number' ? toMoney(x / 100) : toMoney(x));

/** At most three issues, as `path: message` (zod messages name types, never the offending values). */
const issueSummary = (error: z.ZodError): string =>
  error.issues.slice(0, 3).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');

const parseOrThrow = <T>(schema: z.ZodType<T>, p: unknown, what: string): T => {
  const r = schema.safeParse(p);
  if (!r.success) throw new UnexpectedShape(`Unexpected ${what} JSON: ${issueSummary(r.error)}`);
  return r.data;
};

function common(p: z.infer<z.ZodObject<typeof base>>, description: string | null | undefined, desc: ParsedDescription) {
  const variants = p.variants ?? [];
  const v = variants[0];
  return {
    handle: p.handle,
    shopify_id: p.id,
    sku: pyStrip(v?.sku ?? '') || null,
    title: p.title || '',
    available: truthy(v?.available),
    variant_count: variants.length,
    tags: p.tags,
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
