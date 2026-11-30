"""Hand-written pages for the cases the offline HTTP cache does not contain (no Flash Sale PDP, no collection page with
bubbles, no page without a Constructor grid ...). They are NOT recordings of lovepop.com: they mimic only the markup the
Python parsers look at. The expected values are whatever the real Python parsers return (export-html-samples.py runs them).
"""
from __future__ import annotations

_META = '<script id="ProductMetafields" type="application/json">{}</script>'


def _pdp(main_inner: str = "", *, meta: str | None = None, main_id: str = "shopify-section-template--1__main",
         outside: str = "") -> str:
    meta = _META.format("") if meta is None else meta
    return (f"<html><head>{meta}</head><body>"
            f'<div id="shopify-section-header">{outside}</div>'
            f'<div id="{main_id}">{main_inner}</div>'
            '<div id="shopify-section-template--1__recommendations"><span class="flash-sale-badge">Recommended: Flash Sale</span>'
            "<personalize-button></personalize-button></div></body></html>")


def _meta(json_text: str) -> str:
    return f'<script id="ProductMetafields" type="application/json">{json_text}</script>'


SYNTHETIC_HTML: dict[str, tuple[str, str]] = {
    # ---------------- PDP
    "pdp-flash-badge-in-main": ("pdp", _pdp('<span class="flash-sale-badge">  Flash\n Sale   25% off </span>',
                                            meta=_meta('{"metafields": {"flash_sale_badge": "Flash Sale 25% off"}}'))),
    "pdp-two-badges-in-main": ("pdp", _pdp('<b class="flash-sale-badge">A</b><i class="flash-sale-badge"> B  C </i>',
                                           meta=_meta('{"metafields": {"flash_sale_badge": "-"}}'))),
    "pdp-badge-only-outside-main": ("pdp", _pdp("<p>plain</p>", meta=_meta('{"metafields": {"flash_sale_badge": ""}}'),
                                                outside='<span class="flash-sale-badge">menu badge</span>')),
    "pdp-no-main-section-falls-back-to-document": ("pdp", (
        '<html><head>' + _meta('{"metafields": {"flash_sale_badge": "x"}}') + '</head><body>'
        '<div id="shopify-section-header"><span class="flash-sale-badge">header</span></div>'
        '<div id="shopify-section-footer"><personalize-button></personalize-button></div></body></html>')),
    "pdp-personalize-in-main": ("pdp", _pdp('<personalize-button><button>Personalize (+$5)</button></personalize-button>',
                                            meta=_meta('{"metafields": {"title_tag": "T", "n": 3, "f": 1.5, "nested": {"a": [1, 2]}}}'))),
    "pdp-personalize-only-outside-main": ("pdp", _pdp("<p>no button here</p>")),
    "pdp-main-id-not-suffix": ("pdp", _pdp('<span class="flash-sale-badge">x</span>', main_id="shopify-section-template--1__main-extra")),
    "pdp-metafields-malformed-json": ("pdp", _pdp("<p>x</p>", meta=_meta('{"metafields": {oops'))),
    "pdp-metafields-null-and-empty": ("pdp", _pdp("<p>x</p>", meta=_meta('{"metafields": null}'))),
    "pdp-metafields-key-missing": ("pdp", _pdp("<p>x</p>", meta=_meta('{"other": 1}'))),
    "pdp-metafields-empty-script": ("pdp", _pdp("<p>x</p>", meta=_meta(""))),
    "pdp-no-metafields-script": ("pdp", _pdp("<p>x</p>", meta="")),
    "pdp-metafield-badge-number": ("pdp", _pdp("<p>x</p>", meta=_meta('{"metafields": {"flash_sale_badge": 25}}'))),
    "pdp-unicode-metafields": ("pdp", _pdp("<p>x</p>", meta=_meta(
        '{"metafields": {"flash_sale_badge": "Soldes \\u2014 \\u00e9t\\u00e9 \\ud83c\\udf84", "name": "Café ™"}}'))),
    "pdp-empty-document": ("pdp", ""),
    # ---------------- collection pages
    "collection-with-bubbles": ("collection", (
        '<html><body><collection-controller data-constructor-collection-id=" my-grid " data-constructor-collection-enable="TRUE">'
        "</collection-controller>"
        '<script>window.x = {constructorKey : "key_AbC123xyz"};</script>'
        '<nav><a href="/collections/menu-only">Menu only</a></nav>'
        '<div id="shopify-section-template--1__carousel_pinning_1">'
        '<a href="/collections/own-handle">Show All</a>'
        '<a href="/collections/Funny?sort_by=best">  Funny\n  Cards </a>'
        '<a href="https://www.lovepop.com/collections/for-mom#top">For   Mom</a>'
        '<a href="/collections/funny">Funny again</a>'
        '<a href="/products/not-a-collection">Product</a><a>no href</a><a href="/collections/">empty</a>'
        '<a href="/collections/with_underscore-1">Under</a></div>'
        '<div id="shopify-section-template--1__carousel_pinning_2"><a href="/collections/second-section">Second</a></div>'
        '<div id="shopify-section-template--1__other"><a href="/collections/not-in-carousel">X</a></div>'
        "</body></html>")),
    "collection-grid-disabled": ("collection", (
        '<collection-controller data-constructor-collection-id="g" data-constructor-collection-enable="false"></collection-controller>')),
    "collection-grid-enable-missing": ("collection", '<collection-controller data-constructor-collection-id="g"></collection-controller>'),
    "collection-grid-id-blank": ("collection", (
        '<collection-controller data-constructor-collection-id="   " data-constructor-collection-enable="true"></collection-controller>')),
    "collection-no-controller": ("collection", '<html><body><a href="/collections/a">A</a><a href=\'/collections/b\'>single quotes</a></body></html>'),
    "collection-key-in-script-only": ("collection", '<script>var c = {constructorKey: "key_ZZ9"}; other: constructorKey:"key_ignored_second"</script>'),
    "collection-site-links": ("collection", (
        '<a href="/collections/Aa-Bb">1</a><a href="https://lovepop.com/collections/cc/">2</a>'
        '<a href="http://www.lovepop.com/collections/dd?x=1">3</a><a href="https://www.lovepop.com/collections/ee#h">4</a>'
        '<a href="https://other.com/collections/zz">5</a><a href="/collections/ff/extra">6</a><a href="/collections/gg_hh-1">7</a>')),
}

DESCRIPTION_CASES: list[str | None] = [
    None, "", "<p></p>", "<p>Plain paragraph.</p><p>Cover: Hello</p><p>Inside: World</p>",
    "Line one<br>Line two<br/>Line three<BR />Line four", "<div>a</div><div>b</div><ul><li>x</li><li>y</li></ul><ol><li>z</li></ol>",
    "<h1>Title</h1><h2>Sub</h2><table><tr><td>cell</td></tr></table>",
    "<p>Cover: Nbsp&nbsp;text &amp; more &lt;b&gt; &#8482; &eacute;</p>",
    "<p>cover : lower case</p><p>INSIDE:   UPPER   spaced </p>", "<p>Cover: first</p><p>Cover: second</p>",
    "<p>Covered: no match</p><p>Cover</p><p>Inside</p>", "<p>Cover:</p><p>Inside:  </p>",
    "<p>  tabs\t\tand\r\nreturns\f\vhere  </p>", "<p>Size: 5\" x 7\"</p><p>Quantity: 1</p><p>Description: text</p>",
    "<span>inline</span> <b>bold</b><i>it</i>", "text <!-- comment --> after", "<p>unclosed <b>bold", "a < b and c > d",
    "<p>Front: Merry Christmas</p>", "<p>éè — “quoted” ‘single’ …</p>",
    "<p>emoji \U0001F384 and zero​width</p>", "<p>Cover: a</p><br><br><p>Inside: b</p>",
    "<p>x</p>\n<p>y</p>\n\n<p>z</p>", "&nbsp;&nbsp;", "<p>&nbsp;</p><p>text</p>",
]
