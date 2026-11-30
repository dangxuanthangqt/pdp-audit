# Pricing Rules

Price data lives in `data/rules/retail_prices.yaml` and `data/rules/bundle_prices.yaml` (the source of truth).
This document explains how to apply that data. All prices are USD.

**The price compared is always the SELLING price on the PDP** (Shopify `price`, the number customers pay, not the
struck-through compare-at). This applies to single items, packs and bundles alike. Vi confirmed this explicitly.
Reference prices in the YAML files are the normal selling prices.

## 0. Pre-checks and the old-SKU allowance
Pre-checks, in order:
1. Product not on the site → out of scope.
2. Configuration in the skip list → `SKIPPED` ("Not audited: <config>").
3. PDP shows a **Flash Sale** badge → `SKIPPED` ("Flash Sale – price not checked"). Sale prices have no rule (Vi, 2026-11-12), so
   this skips **every** price-related row: the price check and all §8 Odoo price cross-checks. Flash Sale SKUs are also left out
   of peer groups (§5).
   - Detection: the badge is driven by the PDP metafield `flash_sale_badge` (rendered as `.flash-sale-badge`), which is only in the
     PDP HTML. The tag "Q4 Seasonal Flash Sale" is **not** reliable (tagged products without a badge, and badged products without the tag).
   - For peer groups computed over the catalog (where PDP HTML isn't fetched for every product), also leave out any SKU whose
     site selling price ≠ Odoo `retail_price`, because flash prices are not in Odoo.
4. Product not found in the Odoo export → `MANUAL` ("Not in Odoo export").
5. More than one variant → `MANUAL` ("Unexpected multiple variants").

Comparison outcome, once the expected price is known:
- selling price == expected → `PASS`
- selling price > expected → `FAIL`
- selling price < expected:
  - **old SKU** → `PASS` with the note "Old SKU – below standard price (permanent sale list): $9 vs $13".
    Old SKUs are often on a permanent sale list.
  - otherwise → `MANUAL` ("… below the reference, SKU not counted as old (…); check if it is on the permanent sale list").
    Vi (2026-11-12): the old/new cut-off is only approximate, so a below-reference price on a newer SKU is raised for a
    manual check, not failed.
- **Old SKU** = numeric part of the SKU ≤ **5000** (e.g. LP2637). Changed from 5999 by Vi on 2026-11-12: "≤ 5000 is old,
  anything else that doesn't match, raise it for a manual check". The value is in `config/settings.yaml`.
  - For VB/PA SKUs (sentiment sets, bundles, packs), the VB/PA number is not the design number. Use the bundle's
    component SKUs from Odoo (`virtual_bundle_ids`), excluding "Design Sentiment" (PD…) cards. Confirmed by Vi.
    Example: VB15998 "Dad's Touchdown … Sentiment Set" = LP2432 (old) + PD15997 (sentiment, ignored) → old → $11 vs $15 = PASS.
    - All counted components old → old. All new → new.
    - **Mixed** (one component ≤ 5000 and one above) and price below the reference → `MANUAL`
      ("Pack mixes old and new SKUs: LP2432 old; LP13685, LP13686 new"). Not decided by Vi yet; don't guess.
      (The original example VB16013 with LP6753 now counts as all-new under the 5000 cut-off → `MANUAL` as well.)
  - Wreaths use their own age threshold (`wreath_new_min`, 5000 since 2026-11-27, §3) to pick the expected price,
    and that same wreath age decides the old-SKU allowance (e.g. CP4990 = old wreath → allowance applies).

## 1. License vs non-license
- **Authoritative: Odoo `x_taxonomy_license`** (confirmed by Vi, 2026-11-12). Licensed = the field holds a real license
  name; "Not Applicable", "Not Set" or empty = non-licensed. The license name for messages and naming check N7 is this value.
- **Do NOT use `lp_licensed_product`**: it is ticked for licensed products *and* for products that pay royalties to a
  partnership (e.g. every Plushpop has it True with brand "Plushpop"), so it does not mean "licensed" for pricing.
  Likewise `lp_licensed_brand_id` = "Plushpop" is not a license.
- Verified on the 2026-11-11 export: 571 active products are licensed by taxonomy; all 24 Flower Bud Bouquets are licensed;
  standard Plushpop Cards with a taxonomy license are $21 (19/19), without one $19 (17/17).
- Packs/bundles/sentiment sets: use the parent product's own `x_taxonomy_license`.
- Secondary signal: the license name appears in the title (e.g. "Harry Potter™", "Disney's"), or the PDP metafield
  `license_property` is set. If that disagrees with Odoo → keep using Odoo for the price, and add a `MANUAL` note "License flag mismatch".
- `license: null` in the YAML + product is licensed → `NO_REFERENCE` ("No license price for <config> yet – please provide").
  Known case: Removable Sculpture Card has licensed items at $15 in Odoo, with no license price on file.
- `non_license: null` + product is non-licensed → `NO_REFERENCE`.

## 2. Simple configurations (`prices:`)
Expected = `prices[license_status]`. Apply the §0 outcome rules. Every non-PASS result states the expected price, the site price, and the basis.

### Answers from Vi (2026-11-12)
- **Licensed Bouquet**: old licensed bouquets are $26, new ones $24 (YAML `license: {old: 26, new: 24}`; age = §0 cut-off).
  On the site: CP2867–CP5196 have Odoo MSRP $26, CP5368 and later $24. Because the cut-off is 5000, CP5017, CP5025, CP5072
  and CP5196 count as new; at $26 they are `MANUAL` ("Site $26 is the old-line price, but the SKU counts as new").
  Below $26 on an old one (e.g. CP3133 $17) → PASS via the old-SKU allowance.
- **Grand Bouquet** is not a separate configuration: it stays under Bouquet / Bouquet & Sentiment Card, but has its own
  price. Detected by "Grand Bouquet" in the title (YAML `title_variants`). Price = the current site price: Bouquet $29,
  Bouquet & Sentiment Card $31 (CP3578, VB7133…, VB13048…, VB15096…). No licensed Grand Bouquet price → `NO_REFERENCE`.
- **Single-item configuration sold as a pack** (e.g. VB12660 "Year of the Horse Lunar New Year Envelope 3-Pack" and VB6952,
  config Money Holder, Odoo `lp_unit_sku` 3): the configuration is correct; it is an edge case → `MANUAL`
  ("Edge case: Money Holder sold as a 3-pack …"). Applies to configurations marked `single_item: true` (single cards);
  configurations whose price already covers several items (sentiment sets, Notecard Pack, Gift Card Holder 6-pack) are not affected.
- **New fixed prices**: Pop-Up Card 3-Pack non-license $34; Plushpop Card & Bouquet non-license $34 (`bundle_prices.yaml`).
- **Gilded Gold** = an upgraded version of a normal line, so it costs more; its sentiment sets likewise. Detected by
  "Gilded Gold" in the title (`title_variants`). Prices = current site prices: Lovepop Card $15, Suncatcher Bouquet $34,
  Suncatcher Bouquet & Sentiment Card $36. "Gilded Gold" in any other configuration → `NO_REFERENCE` (price needed)
  via `title_edge_cases`.
- **OK Go** = collaboration with the band OK Go, edge case → `MANUAL` in every configuration (`title_edge_cases`).
- **Bouquet & Sentiment Card, non-license, $26**: probably an old bouquet (all current cases use CP2936 / CP4917) →
  `MANUAL` instead of `FAIL` (`manual_prices`).

## 3. Configurations with variants

### Plushpop Card / Plushpop & Sentiment Card: standard vs removable
- Primary: Odoo `lpus_product_type_id` == "Removable Plushpop Card". For sentiment sets (product type "Design Sentiment Bundle"),
  look at the product type of the component SKUs in `virtual_bundle_ids`: one component is the plushpop, the other is a "Design Sentiment" card.
- Cross-check, and fallback if the Odoo data is missing: **removable** = the description contains the sentence
  "Slide out your character and place it on a desk, bookshelf, windowsill, or anywhere that needs a touch of festive cheer."
  Match loosely: case-insensitive, normalized whitespace, and the key phrase "slide out your character" is enough, because the
  rest of the sentence may vary by season. Standard plushpops do not have this sentence.
- If the Odoo product type and the description sentence disagree → keep using Odoo for the price, and add a `MANUAL` note.
- Additional signal (from the image check, informational): the first image has a round badge "Plush is removable".
- Examples: "'Warm Winter Wishes' Holiday Penguin Plushpop Card" = standard, $19. "Christmas Moose Plushpop Card" = removable, $24.
- Prices: standard 19 (license 21); removable 24 (no license version). Sentiment sets: standard 21 (license 23); removable 26.

### Light & Music Card / Light & Music & Sentiment Card
- Title contains "Light-Up Pop-Up Card" → `light_up` ($17; sentiment set $19).
- Title contains "Music and Lights Pop-Up Card" → `music_lights` ($19; sentiment set $21).
- Example: "A Thrill of Hope Nativity Light-Up Pop-Up Card" = $17. "Christmas Train Music and Lights Pop-Up Card" = $19.
- Sentiment set titles end in "Sentiment Set". Use an Odoo subtype field if one exists; otherwise look for
  "Light-Up" / "Music and Lights" / "Music & Lights" anywhere in the title or description. If none are found → `MANUAL`.

### Ornament Card
- Odoo `lpus_product_type_id` == "Metal Ornament Card" → metal. "Ornament" → slicegami or classic (same $13, so the title decides only the label).
  If the Odoo type and the title disagree → `MANUAL`.
- Title contains "Metal Ornament" → metal $24
- Title contains "Slicegami Ornament" → slicegami $13
- Title contains "Classic Ornament" → classic $13
- None of these → `MANUAL` ("Ornament type not identifiable").
- Examples: "Santa Sleigh Ride Metal Ornament Card" $24; "Peace on Earth Angel Slicegami Ornament Card™" $13;
  "Holiday Cardinal Classic Ornament Card" $13.

### Wreaths / Wreaths & Sentiment Card (`wreath_age`)
- Wreath SKUs start with `CP`. Take the numeric part of the SKU: **≥ 5000 = new**, **< 5000 = old**
  (`wreath_new_min` in config/settings.yaml; changed from 5500 to 5000 by Vi on 2026-11-27).
  Wreath sentiment sets have VB SKUs, so use the CP component from Odoo `virtual_bundle_ids`.
- Example from Odoo: CP5048 Enchantingly Eerie Halloween Wreath is now **new** → expected $19, selling $19 → PASS.
  (Under the old 5500 cut-off it was old, expected $24.)
- Wreaths: new $19, old $24, licensed $26 (regardless of age).
- Wreaths & Sentiment Card: new $21, old $26. No licensed version exists yet.
- No SKU available or no numeric part → `MANUAL`.

### Nesting Card (`nesting`)
Vi's rule: licensed → $24; non-licensed with an occasion in the title → $24; non-licensed without an occasion → $19.
The live site does not follow this rule consistently. Several titles that contain an occasion are $19 ("Birthday Party Animals 4-in-1 Nesting Card",
"Mother's Day Thank You 4-in-1 Nesting Card", "Happy Birthday Endless Surprises 4-in-1 Nesting Card"). Vi's decision:
- Licensed: $24 → `PASS`, anything else → `FAIL`.
- Non-licensed: $19 or $24 → `PASS`. Any other price → `FAIL`.
- Add an informational note when price and occasion disagree (occasion in title + $19, or no occasion + $24),
  e.g. "Has occasion 'Birthday' but priced $19 – rule says $24". Keep the status `PASS`, but make the note visible in the UI.
- Occasion detection: Odoo Occasion field (anything other than "Any time"/blank) or occasion keywords in the title.

### Sized items (`by_pack_size`, `by_variant_keyword`)
- Read the size from Odoo `lp_unit_sku` (unit count), else from the title: "12-Pack", "12 Pack", "(Assorted 12-Pack)", "Classroom 8-Pack",
  "12 Day", "24 Day", "Suncatcher" (Advent). Stickerpop with no pack size in the title = single.
- Size not identifiable, or a size with no listed price → `NO_REFERENCE` (the size is new) or `MANUAL` (the size can't be parsed).
- Advent Calendar and Adventure Boxes share the same price table.

### Little Blooms
- 5-pack (Notecard 5-Pack) → $20 fixed.
- Other sizes → mode of the peer group (section 5).

## 4. Fixed bundle/pack prices (`bundle_prices.yaml`)
For configurations with `method: pack`, first try to match an entry in `bundle_prices.yaml`:
- **Packs**: configuration + subtype (if listed) + pack size + license status.
- **Card & bouquet bundles** (usually config "Bouquet & Card Bundle"): card type + bouquet type + license status.
  Card type and bouquet type come from the Odoo components (`virtual_bundle_ids` → each component's `lpus_product_type_id` /
  `x_taxonomy_product_line`; e.g. VB10394 = LP8502 Lovepop card + CP8511 Suncatcher Bouquet). Only if those are missing, use keywords in the title/description
  (e.g. "Luxe Bouquet", "Light-Up Bouquet", "Flower Buds", "Glitter", "Suncatcher Bouquet", "Plushpop", "Music and Lights", "Light-Up Pop-Up Card", "HeartFelt").
  If the components can't be determined → fall back to the mode (section 5) and add the note "bundle components unknown".
- If a match has a price for this license status → compare with that price (`PASS`/`FAIL`).
- If a match exists but its price is `null` for this license status, or there is no match at all → section 5, and flag `NO_REFERENCE`
  in the note ("No fixed price on file; compared to peer mode $X").

## 5. Peer-group mode (packs, bundles, Centerpiece, Centerpiece & Sentiment Card, Little Blooms)
- Group by: Product Configuration + **subtype** + pack size + license status.
  Subtypes must be split, e.g. Ornament Pack metal vs slicegami vs classic, and Light & Music pack light_up vs music_lights.
- Compute the group over **all audited products of that configuration on the site**, not just the open collection.
  This needs a full catalog index of configuration + price + size. Build it from the Odoo export joined with cached product data.
  If the cache is incomplete, add a "Refresh peer prices" action that fetches the products of that configuration.
- Expected = the most common selling price in the group (the mode).
  - Price == mode → `PASS`.
  - Price != mode → `FAIL` ("Peer mode is $33 (4 of 5 SKUs); this SKU is $37").
  - Tie for the mode → `MANUAL` and list the price distribution.
  - Group has only 1–2 SKUs → `PASS` with the note "Only x SKU(s) to compare".
- Always show the group's price distribution in the UI tooltip/detail, e.g. "$33 ×4, $37 ×1".

## 6. Unknown configuration
A configuration not present in `retail_prices.yaml` (a new product line) → `NO_REFERENCE` ("New configuration – price not on file").
Keep a running list of these on the dashboard so Vi can provide the prices.

## 7. Output fields per price check
`site_value` (selling price, plus the compare-at price if shown), `rule_text` (e.g. "Plushpop Card · removable · non-license = $24"),
`status`, `reason`, `basis` (which signals decided the subtype: Odoo field / description sentence / title keyword / SKU number).

## 7b. Implementation notes (Phase 2, 2026-11-12)
Decisions made while implementing, where the docs above were silent. Check items: `price`, `price_signals`,
`odoo_msrp`, `odoo_retail`, `odoo_compare_at`.
- **Pack size**: Odoo `lp_unit_sku` and the title's "#-Pack" are both read. If both exist and differ → `MANUAL`
  ("Pack size unclear: Odoo lp_unit_sku = 1, title says 12-Pack"). Real cases: VB8472, VB12669, VB10397, VB12668, VB8549, PA6072.
- **SKU age of PA/VB SKUs without design components** (e.g. Stickerpop/Notecard packs) is unknown → a below-reference price is `MANUAL`.
- **Secondary signals** (§1 license, §3 removable plush) go into their own row `price_signals` (PASS / MANUAL); the price
  itself keeps using Odoo. License signals: PDP metafield `license_property`, and a license name followed by ™/® in the title.
  The removable-plush description cross-check runs on single Plushpop Cards only: sentiment-set descriptions never carry the sentence.
- **Flash Sale status unknown** (PDP not fetched): a non-PASS price/Odoo-price result becomes `MANUAL` with a note, but only
  when the site price differs from Odoo `retail_price` (flash prices are not in Odoo).
- **Odoo original price (§8)** is skipped for pack/bundle/peer-mode items and for `by_pack_size` sizes > 1 (MSRP = sum of singles,
  e.g. Paperpop 12-pack MSRP $84 = 12 × $7).
- **Nesting**: the nesting rule is applied as written (no old-SKU allowance).
- **Old-SKU threshold and wreath threshold** live in `config/settings.yaml`.
- **Bundles whose type can't be determined** (no Odoo components, no keywords in the title, e.g. "Thinking of You Bundle")
  are compared with the mode of all bundles of that configuration + size + license.

## 8. Odoo cross-checks (separate rows in the UI, under Price)
Highlight, don't block. Vi wants these differences surfaced:
- **Odoo original price vs reference**: Odoo `x_original_msrp_price` ≠ the reference price for this product → `FAIL`
  ("Odoo original price $15, rule $13"). Skip for packs/bundles, whose MSRP is the sum of the single prices.
  A real export shows many such cases, e.g. ~115 non-license Lovepop Cards with MSRP $15, Bouquet license MSRP $26,
  Suncatcher Card $17, and Bouquet & Sentiment Card $41/$26. They are expected to show up.
- **Site selling price vs Odoo `retail_price`**: differ → `FAIL` ("Site $19, Odoo $24 – sync issue?").
- **Site compare-at vs Odoo `x_compare_at_price`**: differ (treating empty and 0 as equal) → `MANUAL`.
- Odoo price is 0 or empty → `MANUAL` ("Missing price in Odoo").
