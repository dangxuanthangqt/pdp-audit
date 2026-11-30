# Image check – running notes (read this after /clear)

Purpose: let a fresh Claude Code session pick up the image vs description check without the old chat.
Update the **Batch log** and **Next steps** after every batch. Rules: `docs/image-check/IMAGE_DESC_CHECK.md`.

Last updated: 2026-11-30.

## Where things stand
- Christmas = `pop-up-christmas-cards` (menu page, Constructor grid `holiday-cards`) + its 19 bubbles + the Religious
  sub-bubbles: 25 collections, 1,259 unique products. Price/name/description checks: 100 % done.
- Image check done: 740 products. **Remaining: 519 sentiment sets** (VB…, "… & Sentiment Card"). All non-sentiment
  Christmas products are done.
- lovepop.com may block the tool (Cloudflare 429). Image downloads use cdn.shopify.com and Constructor, which are not
  blocked; collections were scanned with `scan --offline`, so `personalize_option` is null for most products.

## Token saving (Vi, 2026-11-30)
- Images are downloaded **600 px wide** (default of `image-batch`, stored in `images/<handle>/w600/`). Use `--width 1024`
  only to re-check one product whose small text could not be read.
- Identical image files are listed once: a later copy has an entry in the product's `same_as` map
  (`{"<this file>": "<first file>"}`). View the first file once and reuse what you saw; don't open the copy.
  To get the most reuse, keep products that share images in the same part (sentiment sets of one design are next to
  each other in the manifest, so split in order, don't shuffle).
- Measured cost so far (1024 px): ~10.5K tokens per sentiment set, ~11–21K per other product.
  Estimate for the 519 sentiment sets (not measured yet): ~3.5M tokens at 600 px, ~2.3M if shared images are
  skipped as above (old way ~5.5M).
- Work in batches and `/clear` between them: each batch ≈ 100–150 products (4–6 parts of ~25).

## How to run one batch (copy these steps)
1. See what is left: `npm run cli -- image-status -c pop-up-christmas-cards`
2. Prepare images (only sentiment sets, 600 px):
   `npm run cli -- image-batch -c pop-up-christmas-cards --only-sentiment --limit 125`
   It prints products, images and unique images, and writes `ai-queue/pop-up-christmas-cards/manifest.json`.
3. Parts of ~25 in manifest order: `image-batch` writes them itself above 15 products (it lists them) →
   `manifest-part-N.json` next to `manifest.json`.
4. Start one sub-agent per part with the prompt below (run in background, in parallel).
5. Each agent writes `results/part-N.json` and runs `npm run cli -- image-import …`.
6. When all parts are back: apply the consistency review (below), re-import changed parts, run step 1 again,
   then add a line to the Batch log and update Next steps. Then `/clear`.

### Sub-agent prompt (replace {COLLECTION} and {N})
```
You are grading Lovepop product pages: do the product images match the product text? Work in the project at
the current folder of this Claude Code session (pdp-audit-web).
COLLECTION: {COLLECTION}. INPUT: `ai-queue/{COLLECTION}/manifest-part-{N}.json`.
FIRST read `docs/image-check/IMAGE_DESC_CHECK.md` fully and follow it exactly.
FOR EACH PRODUCT: read its text fields, then view its images with the Read tool, then grade the six checks.
- SAVE TOKENS: if an image path is a key in the product's `same_as` map and you already viewed the file it points to,
  do not open it again; reuse what you saw. Otherwise view every image.
- PASS = clearly consistent; FAIL = clear factual error (wrong text quoted, wrong product); MANUAL = unsure or a
  concrete detail (character, object, colour, quoted phrase, size, count) visibly differs. Never PASS with a
  "minor" note. Never invent what an image shows.
- "& Sentiment Card" sets: the flat sentiment card is expected; compare its text with any text the description quotes.
- Cover/Inside/Front empty → compare with text the description quotes; nothing to compare → PASS
  "No Cover/Inside field on the PDP". Inside not shown → PASS "Inside not shown".
- Slide-out note (SAS, white insert with a round heart pull tab), when the description claims one: PASS if visible
  or personalize_option true; pack (configuration contains "Pack" or "#-Pack" in title) with false and not visible →
  MANUAL "Pack: slide-out note claimed, not visible; pack pages have no Personalize option (rule for packs pending)";
  other false and not visible → FAIL; null and not visible → MANUAL.
- Light & Music: lights plausible when lit LEDs/glow or a badge shows; music can't be seen.
- Non-PASS checks need a reason; overall = worst of the six; summary required when not PASS.
- observations: removable_badge, loooooong_size, ornament_type_seen. Copy `fingerprint` from the manifest entry.
OUTPUT: `ai-queue/{COLLECTION}/results/part-{N}.json` = {"collection": "{COLLECTION}",
"checked_at": "<now ISO>", "model": "Claude Code subagent", "results": [...]}, written with the Write tool (UTF-8,
no BOM), rewritten every ~5 products. Then run
`npm run cli -- image-import ai-queue/{COLLECTION}/results/part-{N}.json` until it imports.
Do not modify any other project file. Do not access the internet.
FINAL REPLY (short): the import line, one line per FAIL/MANUAL `[STATUS] SKU – summary`, at most 3 notes.
```

## Consistency review (after every batch)
Sub-agents drift on borderline cases. Before reporting, re-grade outliers so the same kind of finding gets the same
status everywhere:
- A concrete detail in the description that differs from the picture (holly vs lights, teal vs green, "kneels" vs
  standing, extra character) → MANUAL, never PASS.
- Wrong quoted text, copied description of another product, wrong product in a photo → FAIL.
- Pack slide-out note claims → MANUAL (rule pending, see below).
Edit the part file (subject_match / feature_claims status + reason, overall, summary) and re-import that part.

## Batch log
| Date | Collection | Products | PASS | FAIL | MANUAL | Tokens (approx.) |
|---|---|---|---|---|---|---|
| 2026-11-26 | funny-christmas-cards | 153 | 144 | 1 | 8 | 1.65M |
| 2026-11-27 | advent-countdown-calendars | 15 | 13 | 1 | 1 | 0.31M |
| 2026-11-27 | christmas-light-up-cards | 156 | 126 | 2 | 28 | 1.68M |
| 2026-11-27 | Ornaments + Boxed + Bouquets + Disney | 219 | 180 | 2 | 37 | 2.6M |
| 2026-11-30 | pop-up-christmas-cards (non-sentiment) | 196 | 166 | 2 | 28 | 2.2M |

## Open decisions (ask Vi, don't guess)
- Slide-out note rule for **packs** (pack pages never show the Personalize button): skip the rule for packs, or
  require an image of the note? 9+ packs are MANUAL meanwhile.
- Non-Christmas products on the Christmas page (Kwanzaa, Groundhog Day, Hanukkah Stickerpops, LP15753, LP3246 Elsa
  birthday, VB8549 Seasonal Birds, CP5514 anniversary): remove from the collection?

## Next steps
1. (Vi paused on 2026-11-30.) When Vi says go: run the 519 sentiment sets in ~4 batches of ~130, 600 px, using
   `same_as` to skip repeated images. Record the real token cost of the first batch here and correct the estimate.
2. After Cloudflare stops blocking (IT ask pending): normal rescan of the Christmas collections to read the
   Personalize button and Flash Sale badge, then re-grade the slide-out note MANUALs.
3. Then the next seasons (Hanukkah, New Year, Lunar New Year, Valentine's Day).
