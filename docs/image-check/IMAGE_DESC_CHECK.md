# Image vs Description Check

Done by **Claude Code itself** (no Anthropic API key, no paid API calls). Claude Code looks at the images with its
Read tool, which counts against Vi's Claude plan usage, so this runs on one collection at a time, on request.
Typical request from Vi: "check images for collection <handle or URL>".

## Workflow
1. `npm run cli -- image-batch -c <handle> [--limit N] [--handle H …] [--recheck] [--bubbles]` (or "Chuẩn bị" on the web page)
   - Uses the cached products of that collection (scan the collection first if the cache is stale).
   - Downloads each PDP's images from cdn.shopify.com, resized by the CDN (`?width=600` by default since 2026-11-30,
     `--width 1024` for tiny text; no local image library), into
     `ai-queue/<collection>/images/<handle>/w600/01.jpg …`. Files already there are reused.
   - Identical image files are marked: a later copy appears in the product's `same_as` map pointing to the first file,
     so it is viewed once. The manifest also reports `images` and `unique_images`.
   - Running notes for batches (state, sub-agent prompt, batch log): `docs/image-check/IMAGE_CHECK_NOTES.md`.
   - Writes `manifest.json` with, per product: handle, sku, title, configuration, product_type, description_text,
     cover_text, inside_text, fingerprint, image file paths and download errors.
   - Default: products never checked, or whose content changed since their check. A stored result keeps the
     **fingerprint** of what was looked at (image URLs, title, description, Cover, Inside, Odoo configuration); when it
     no longer matches, the UI shows the row as PENDING "changed since the image check (was FAIL)". `--recheck` also
     includes unchanged checked products. (This replaces "older than fetched_at": every scan refreshes fetched_at.)
   - Always exclude products marked **Done** (see UI_SPEC "Done"), unless they were re-opened because their content
     changed, and products whose configuration is not audited (shown as SKIPPED).
2. Claude Code goes through the manifest product by product: reads the text fields, views the images, and records a result.
   Work in chunks of ~10 products and write results incrementally, so an interruption loses nothing.
3. `npm run cli -- image-import ai-queue/<collection>` (every `results/*.json` of the batch; or one file of it)
   stores the results in the DB. The web UI shows them immediately (reload).
4. Report to Vi: counts by status, plus a short list of the FAIL/MANUAL items.

A ready-made slash command for this is `.claude/commands/check-images.md`.

## What to check (per product)
| Key | Check |
|---|---|
| `product_type_match` | The product in the images is the type the description and configuration describe (plush vs paper pop-up, bouquet type, ornament material metal vs paper, wreath, centerpiece, light-up elements visible). |
| `subject_match` | The main character/animal/object in the images matches the description and title (e.g. title says penguin, images show a penguin). |
| `cover_text_match` | Text on the card cover in the images matches the PDP **Cover:** field ("Blank" = no text on the cover). Loooooong Cards have a **Front:** line instead (`front_text` in the manifest, Vi 2026-11-27): compare the text printed on the card with it. |
| `inside_text_match` | Text inside the card (if visible) matches the **Inside:** field. |
| `feature_claims` | Features claimed in the description are plausible from the images (lights, music badge, removable plush, slide-out note, expands to 2 feet / 18 inches). |
| `wrong_images` | No image clearly belongs to a different product. |

**Slide-out note (Vi, 2026-11-26).** The slide-out note is the SAS: the flat white insert tucked into the card, with a
small round pull tab showing a heart at the bottom edge. The PDP offers "Personalize (+$5)" exactly when the product has
it (`personalize_option` in the manifest, read from the PDP HTML: `<personalize-button>` in the main section).
For `feature_claims`, when the description says the product includes a slide-out note:
- `PASS` if the note/pull tab is visible in an image **or** `personalize_option` is true;
- `FAIL` if `personalize_option` is false and no image shows it ("Description says slide-out note, but the PDP has no
  Personalize (+$5) option and no image shows the note");
- `MANUAL` if `personalize_option` is null (PDP page not read) and no image shows it.

Informational observations (record them, don't grade them):
- `removable_badge`: true/false. Whether a "Plush is removable" badge is visible on the first image (cross-check with the price rule).
- `loooooong_size`: "2 feet" / "18 inches" / unknown, if visible.
- `ornament_type_seen`: metal / slicegami / classic / unknown.

## Grading
- `PASS`: clearly consistent.
- `FAIL`: a clear mismatch. Always say what is seen vs what is claimed.
- `MANUAL`: unsure (small or blurry text, ambiguous object). Prefer `MANUAL` over guessing.
These results are suggestions for Vi's manual review. Never phrase them as certain when text is hard to read.

## results.json schema
```json
{
  "collection": "christmas-cards",
  "checked_at": "2026-11-11T10:00:00Z",
  "results": [
    {
      "handle": "christmas-moose-plushpop-card",
      "sku": "LP1234",
      "overall": "PASS | FAIL | MANUAL",
      "checks": {
        "product_type_match": {"status": "PASS", "reason": ""},
        "subject_match":      {"status": "PASS", "reason": ""},
        "cover_text_match":   {"status": "MANUAL", "reason": "Cover text too small to read"},
        "inside_text_match":  {"status": "PASS", "reason": "Inside not shown; field says Blank"},
        "feature_claims":     {"status": "PASS", "reason": ""},
        "wrong_images":       {"status": "PASS", "reason": ""}
      },
      "observations": {"removable_badge": true, "loooooong_size": null, "ornament_type_seen": null},
      "summary": "One sentence for the UI"
    }
  ]
}
```
`image-import` validates this schema and rejects the whole file (stores nothing) on any problem: unknown handle,
missing or unknown check key, status not PASS/FAIL/MANUAL, a non-PASS check without a reason, `overall` not equal to
the worst check, a non-PASS result without `summary`. Optional per result: `fingerprint` (copied from the manifest;
taken from the batch's `manifest.json` when absent). Import is an upsert, so re-importing the growing file
after each chunk is safe.
