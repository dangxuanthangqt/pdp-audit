// Port of tests/test_parse.py: description Cover/Inside, products.json normalisation, PDP HTML (Flash Sale badge,
// metafields, Personalize button).
import { expect, it } from 'vitest';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { portedModule } from '../../helpers/ported-module';

const T = 'tests/test_parse.py::';
const descriptionParse = () => portedModule('lib/fetch/description-parse.ts');
const htmlParse = () => portedModule('lib/fetch/html-parse.ts');

it(`[py:${T}test_cover_inside_from_description]`, async () => {
  const body = '<p data-oe-version="2.0"><strong>Cover:</strong> "COME TO THE DARK SIDE"</p>' +
    '<p><strong>Inside: </strong>"...WE HAVE COOKIES"</p>' +
    '<p><strong>Description: </strong>Bring some holiday humor &amp; fun.</p>';
  const d = (await descriptionParse()).parseDescription(body);
  expect(d.cover_text).toBe('"COME TO THE DARK SIDE"');
  expect(d.inside_text).toBe('"...WE HAVE COOKIES"');
  expect(d.description_text).toContain('holiday humor & fun');
});

it(`[py:${T}test_cover_blank_and_br_separated]`, async () => {
  const d = (await descriptionParse()).parseDescription('<p><strong>Cover:</strong> Warm Winter Wishes <br><strong>Inside:</strong>&nbsp;Blank</p>');
  expect(d.cover_text).toBe('Warm Winter Wishes');
  expect(d.inside_text).toBe('Blank');
});

it(`[py:${T}test_no_cover_inside]`, async () => {
  const { parseDescription } = await descriptionParse();
  const d = parseDescription('<p>Open the card and discover...</p>');
  expect(d.cover_text).toBeNull();
  expect(d.inside_text).toBeNull();
  expect(parseDescription(null).description_text).toBe('');
});

it(`[py:${T}test_normalize_product_compare_at_zero_is_none]`, async () => {
  const { normalizeProduct } = await portedModule('lib/fetch/product-normalize.ts');
  const p = { id: 1, handle: 'x', title: 'X Pop-Up Card', body_html: '', product_type: 't', tags: ['a'],
    updated_at: 'u', images: [{ src: 'https://i/1.jpg' }],
    variants: [{ sku: 'LP1', price: '13.00', compare_at_price: '0.00', available: true }] };
  const r = normalizeProduct(p);
  expect(r.price).toBe(13.0);
  expect(r.compare_at_price).toBeNull();
  expect(r.sku).toBe('LP1');
  expect(r.variant_count).toBe(1);
  expect(r.image_urls).toEqual(['https://i/1.jpg']);
  p.variants[0]!.compare_at_price = '201.00';
  expect(normalizeProduct(p).compare_at_price).toBe(201.0);
});

function pdp(metafields: Record<string, unknown>, mainBadge: boolean, otherBadge = false): string {
  const badge = '<a href="/collections/the-vault" class="flash-sale-badge"><svg></svg> Flash Sale </a>';
  return '<html><body>' +
    '<div id="shopify-section-template--1__breadcrumb">Home / Card Pack</div>' +
    `<section id="shopify-section-template--1__main"><div class="price">$129</div>${mainBadge ? badge : ''}` +
    `<script type="application/json" id="ProductMetafields">${pyJsonDumps({ metafields })}</script>` +
    '</section>' +
    `<div id="shopify-section-template--1__recs">${otherBadge ? badge : ''}</div>` +
    '</body></html>';
}

it(`[py:${T}test_flash_sale_badge_detected]`, async () => {
  const r = (await htmlParse()).parsePdpHtml(pdp({ flash_sale_badge: 'Flash Sale', format: 'Assorted Pack' }, true));
  expect(r.flash_sale).toBe(true);
  expect(r.flash_sale_metafield).toBe('Flash Sale');
  expect(r.metafields.format).toBe('Assorted Pack');
  expect(r.flash_sale_badge_text).toBe('Flash Sale');
});

it(`[py:${T}test_badge_outside_main_section_ignored]`, async () => {
  const r = (await htmlParse()).parsePdpHtml(pdp({ format: 'Lovepop Card' }, false, true));
  expect(r.flash_sale).toBe(false);
  expect(r.flash_sale_metafield).toBeNull();
});

it(`[py:${T}test_no_metafields_script]`, async () => {
  const r = (await htmlParse()).parsePdpHtml('<html><body><p>hi</p></body></html>');
  expect(r.metafields).toEqual({});
  expect(r.metafields_found).toBe(false);
  expect(r.flash_sale).toBe(false);
});

it(`[py:${T}test_personalize_button_means_slide_out_note]`, async () => {
  // Vi 2026-11-26: a PDP with "Personalize (+$5)" has the slide-out note (SAS); packs usually don't offer it.
  const { parsePdpHtml } = await htmlParse();
  const btn = '<personalize-button class="new-horizontal-personalize-btn" data-product-handle="x">' +
    '<span> Personalize </span><span> (+$5) </span></personalize-button>';
  const html = pdp({}, false).replace('<div class="price">$129</div>', `<div class="price">$13</div>${btn}`);
  expect(parsePdpHtml(html).personalize).toBe(true);
  expect(parsePdpHtml(pdp({}, false)).personalize).toBe(false);
});
