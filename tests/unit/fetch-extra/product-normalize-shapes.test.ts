// A product the storefront sends in an unexpected shape is one bad item, not a crash: normalisation throws a
// FetchError subclass (the Python catch lists name FetchError) and accepts what Python's `p.get(...) or default` accepts.
import { expect, it } from 'vitest';
import { FetchError, UnexpectedShape } from '@/lib/fetch/http-errors';
import { normalizeProduct, normalizeProductJs } from '@/lib/fetch/product-normalize';

it('a malformed product throws UnexpectedShape, a FetchError, with a short readable message', () => {
  const bad = [
    () => normalizeProduct({ handle: 'h', variants: 'x' }),
    () => normalizeProduct({ handle: 'h', title: 5 }),
    () => normalizeProductJs({ handle: 5 as unknown as string }),
    () => normalizeProductJs({ handle: 'h', images: 'nope' }),
  ];
  for (const run of bad) {
    let err: unknown;
    try {
      run();
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(UnexpectedShape);
    expect(err).toBeInstanceOf(FetchError);
    expect((err as Error).name).toBe('UnexpectedShape');
    expect((err as Error).message).toMatch(/^Unexpected product( \.js)? JSON: /);
    expect((err as Error).message.length).toBeLessThan(300);
  }
});

it('tags: anything falsy is [], an array keeps its strings, a comma text (older Shopify format) is split, junk is dropped', () => {
  for (const tags of [null, undefined, false, 0, '', []]) expect(normalizeProduct({ handle: 'h', tags: tags as never }).tags, String(tags)).toEqual([]);
  expect(normalizeProduct({ handle: 'h', tags: ['a', 'b c'] }).tags).toEqual(['a', 'b c']);
  expect(normalizeProduct({ handle: 'h', tags: ['a', 7, null, { x: 1 }, true] as never }).tags).toEqual(['a', '7']);
  expect(normalizeProduct({ handle: 'h', tags: 'Holiday, Cards ,,Pop-up' as never }).tags).toEqual(['Holiday', 'Cards', 'Pop-up']);
  expect(normalizeProductJs({ handle: 'h', tags: 'x, y' as never }).tags).toEqual(['x', 'y']);
  expect(normalizeProductJs({ handle: 'h', tags: ['x'] }).tags).toEqual(['x']);
});

it('id: a number, a numeric text and a missing id are accepted; anything else is "no id", not a failed product', () => {
  expect(normalizeProduct({ handle: 'h', id: 123 }).shopify_id).toBe(123);
  expect(normalizeProduct({ handle: 'h', id: '8123456789012' as never }).shopify_id).toBe(8123456789012);
  for (const id of [null, undefined, '', 'abc', {}, [], true, 1.5, Number.NaN, '12abc']) {
    expect(normalizeProduct({ handle: 'h', id: id as never }).shopify_id, String(id)).toBeNull();
  }
  expect(normalizeProductJs({ handle: 'h', id: '77' as never }).shopify_id).toBe(77);
});

it('falsy variants / images (0, false, "") count as empty like Python `or []`', () => {
  for (const v of [null, false, 0, '']) {
    expect(normalizeProduct({ handle: 'h', variants: v as never, images: v as never })).toMatchObject({ variant_count: 0, sku: null, image_urls: [] });
    expect(normalizeProductJs({ handle: 'h', variants: v as never, images: v as never })).toMatchObject({ variant_count: 0, image_urls: [] });
  }
});

it('a price that is not a number is an UnexpectedShape (Python: ValueError, caught with FetchError), not a bare Error', () => {
  expect(() => normalizeProduct({ handle: 'h', variants: [{ price: 'abc' }] })).toThrow(UnexpectedShape);
  expect(() => normalizeProductJs({ handle: 'h', variants: [{ compare_at_price: 'n/a' }] })).toThrow(UnexpectedShape);
});
