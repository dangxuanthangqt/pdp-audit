# UI Spec

A local web app (http://localhost:8000). Desktop-first, clean and dense, readable. The user reviews hundreds of rows,
so favor compact tables over big cards. The UI can be in English, with Vietnamese-friendly fonts (full diacritics).

## 1. Dashboard / Collections page (`/`)
- **First block: "Priority – upcoming seasons"** panel, per `docs/SEASONS.md`.
- Top bar: app name, catalog index age + "Refresh catalog index" button, Odoo export file name + date, rule files last modified.
- Summary tiles: products audited, FAIL, MANUAL, NO_REFERENCE, PENDING image checks, and items Vi marked "Needs fix".
- **"Missing reference prices" panel**: every NO_REFERENCE case grouped by configuration/size/license, so Vi can
  send the prices in one go.
- Collections table, covering **all collections** on the site (possibly several hundred):
  columns are Title | Handle | # products | # FAIL | # MANUAL | # image PENDING | Last scanned | link to the live collection.
  - Search box (title/handle), sortable columns, and pagination or virtual scroll.
  - Counts are blank until that collection has been scanned; "Not scanned yet" is a valid state.
- Input box: "Open a collection by URL" (accepts a full lovepop.com collection URL or a handle).

## 2. Collection page (`/collections/<handle>`)
Header: collection title, link to the live page, product count, last scanned, "Rescan collection" button (with progress
indicator), and "Export to Excel" button. Show a hint: to run the image check, ask Claude Code `/check-images <handle>`.

### Filters (combinable, kept in the URL query string)
- Only PDPs with issues (any FAIL / MANUAL / NO_REFERENCE)
- By check area: Price / Name / Image-Description (+ the individual check items)
- By automatic status, and by Vi's review status (blank / OK / Needs fix / Fixed)
- Search by SKU or title
- Configuration dropdown

### PDP list
Products are shown in the same order as on the live collection page. Each product is one block:

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ [img][img][img][img][img]  (thumbnails, click = lightbox with full-size images)             │
│ 'Warm Winter Wishes' Holiday Penguin Plushpop Card                         [open PDP ↗]   │
│ SKU LP1234 · Plushpop Card · Non-license · $19 · In stock                                 │
│ ▸ Description (collapsed by default; Cover: … / Inside: … shown inline)                   │
│                                                                                           │
│ Check item        | On site          | Rule                        | Auto result | Review | Note │
│ Price             | $19              | Plushpop · standard · NL=$19| ✅ PASS      | [▾]    | [..] │
│ Name – pattern    | … Plushpop Card  | {name} Plushpop Card        | ✅ PASS      | [▾]    | [..] │
│ Name – trademark  | –                | …                           | ✅ PASS      |        |      │
│ Name – #-Pack     | –                |                             | ✅ PASS      |        |      │
│ Name – formatting | …                |                             | ⚠️ MANUAL    |        |      │
│ Name – spelling   | …                |                             | ✅ PASS      |        |      │
│ Name – recipient  | n/a              |                             | — SKIPPED   |        |      │
│ Name – license    | n/a              |                             | — SKIPPED   |        |      │
│ Name – duplicate  | –                |                             | ✅ PASS      |        |      │
│ Image vs desc.    | (summary)        | see IMAGE_DESC_CHECK.md     | ⏳ PENDING   |        |      │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```
- Columns: **Check item | On site | Rule | Auto result (status + reason) | Review status | Note**.
- Status colors: PASS green, FAIL red, MANUAL amber, NO_REFERENCE purple, SKIPPED grey, PENDING blue-grey.
  Use an icon + text label as well as color.
- A product block gets a colored left border showing its worst status.
- "Collapse passing rows" toggle (default ON): rows that PASS are folded into one line "7 checks passed". Click to expand.
- Image vs description row expands to show the per-check results and observations from the image check.
- Price row detail: the basis (which signal decided the subtype) and, for peer-mode checks, the price distribution.

### Review status + note
- Review status dropdown per row: blank / OK (reviewed, fine) / Needs fix / Fixed.
- Note: a free-text field that autosaves (on blur or after 1s debounce), with a small "saved" indicator.
- Stored in SQLite, keyed by product + check item, so the same review shows in every collection containing the product.
- Reviews survive rescans. If the automatic result for that row changes after a review, show a small badge
  "result changed since review".
- Bulk action: select rows → set review status.

### "Done" (product-level sign-off): checked once, not re-checked
Vi wants a product she has finished reviewing to drop out of future checking.
- Each product block has a prominent **"✓ Done"** button and an optional note field ("sign-off note").
  Clicking it stores `done_at`, the sign-off note, and a **snapshot fingerprint** of the reviewed content:
  title, selling price, compare-at price, Flash Sale flag, description text, Cover/Inside, image URLs, plus the Odoo fields used by the checks.
- Done products:
  - are hidden from collection pages by default (filter "Show done" brings them back, greyed out with the done date and note);
  - are not re-checked on rescan (price/name checks skipped) and are excluded from `image-batch` (saves Claude plan usage);
  - still count in the collection totals as "Done".
- **Re-open on change**: on every rescan, compare the fresh data with the snapshot. If anything in the fingerprint changed,
  automatically re-open the product: clear Done, run all checks again, and show the badge "Changed since done on <date>"
  with a field-level diff (e.g. "price $19 → $24", "2 images replaced"). This way nothing that changed on the site slips through.
- "Undo Done" button on a done product.
- Bulk: select products → "Mark done". The collection header has "Mark all PASS products done" (only those with no FAIL/MANUAL/NO_REFERENCE and no "Needs fix" review).
- Dashboard tile: done / total per collection, and a progress bar.
- Done state is keyed by SKU (not by collection), so finishing a product in one collection also marks it done in every other collection.

## 3. Excel export
- Button on the collection page (current filters applied) and on the dashboard (all scanned collections).
- One sheet per area: Price, Name, Image-Description, plus a Summary sheet.
- Columns: Collection, SKU, Title, PDP URL, Configuration, License, Check item, On site, Rule, Auto status, Reason,
  Review status, Note, Checked at.
- Fill colors match the UI statuses. Freeze the header row and turn on autofilter.

## 4. Future (do not build now, but don't block it)
- Read-only sharing with the team: e.g. a "Publish read-only snapshot" that renders static HTML with the data embedded,
  or a hosted deployment with read-only users. Keep templates and data access separated to make this easy.
