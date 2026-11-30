// The image-check content fingerprint is memoised by a native digest of the same snapshot (W2: the Python-compatible
// JSON text is the slow part of a listing). The memo must never hand back the fingerprint of other content.
import { describe, expect, it } from 'vitest';
import type { CheckProduct } from '@/lib/domain/product';
import { contentFingerprint } from '@/lib/signoff/image-staleness';

const prod = (over: Partial<CheckProduct> = {}): CheckProduct => ({
  handle: 'p', sku: 'LP1', title: 'Penguin Card', description_text: 'A card', cover_text: 'Hi', inside_text: null,
  image_urls: ['https://cdn.shopify.com/a.jpg'], odoo: { product_configuration: 'Lovepop Card' }, ...over,
} as CheckProduct);

describe('contentFingerprint memo', () => {
  it('same content, same fingerprint; any changed field, another; restored content, the first again', () => {
    const first = contentFingerprint(prod());
    expect(contentFingerprint(prod())).toBe(first);
    const variants = [
      prod({ title: 'Penguin Card!' }), prod({ description_text: 'A card.' }), prod({ cover_text: null }), prod({ inside_text: '' }),
      prod({ image_urls: ['https://cdn.shopify.com/b.jpg'] }), prod({ image_urls: [] }), prod({ odoo: { product_configuration: 'Plushpop Card' } }),
      prod({ odoo: null }),
    ];
    const seen = new Set([first, ...variants.map(contentFingerprint)]);
    expect(seen.size).toBe(variants.length + 1);
    expect(contentFingerprint(prod())).toBe(first);
    expect(first).toMatch(/^[0-9a-f]{16}$/);
  });

  it('null and undefined fields fingerprint alike (Python None), "" does not', () => {
    expect(contentFingerprint(prod({ inside_text: undefined }))).toBe(contentFingerprint(prod({ inside_text: null })));
    expect(contentFingerprint(prod({ inside_text: '' }))).not.toBe(contentFingerprint(prod({ inside_text: null })));
  });
});
