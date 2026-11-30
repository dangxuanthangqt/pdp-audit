# Progress and next steps

Last updated: 2026-11-19. Read this together with `CLAUDE.md` (spec) and the docs it links to.

## Working with Vi
- Reply in Vietnamese; code, comments and docs in English. She is not a developer: give copy-paste commands.
- Stop at the end of each phase and wait for her feedback. Never guess a business rule: mark it MANUAL and ask.
- Organization rule: use a connector when one covers the data (Lovepop Data, Google Drive, Shopify…); only use a browser
  when no connector does, and say why first.

## Running the app
- Start: double-click `Start PDP Audit.bat`, or `.\audit.bat serve` → http://localhost:8000.
- A server started inside a Claude Code session dies with that session. Start it detached:
  `Start-Process .venv\Scripts\python.exe -ArgumentList "-m","audit","serve","--no-browser" -WindowStyle Hidden`.
  Restart it after code changes. Find the old one with `Get-NetTCPConnection -LocalPort 8000`.
- Tests: `.\.venv\Scripts\python.exe -m pytest -q`. 226 tests passing.
- **Only collections active on the site are reviewed (Vi, 2026-11-20).** collections.json lists ~577 published
  collections, but most are not linked anywhere (old promos, ad/SEO landing pages). Active = linked from the lovepop.com
  home page (menu, footer, page body; ~111). `data.refresh_site_links` reads `/` and sets `collections.on_site`; it runs
  with "Refresh catalog index" / `audit collections` and at the start of a season refresh when older than 24 h. A failed
  or empty read keeps the previous marks. The dashboard table shows only these (`/?all=1` shows all); seasonal
  collections (Part A) are only these (Christmas: 6 instead of 60). Any collection can still be opened by URL.
- **Season refresh is light (2026-11-20).** Part B is checked from the catalog index (see its age on the dashboard);
  a PDP page is opened only when the Flash Sale badge is unknown and a price result is FAIL/MANUAL. Before, every Part B
  product cost 2 requests (~1,900 for Christmas), which triggered HTTP 429.
- **HTTP 429 = Cloudflare in front of lovepop.com (found 2026-11-20).** It rate-limits by client fingerprint, not by IP
  or headers: at the same moment the tool's httpx client got 429 (`server: cloudflare`, `Retry-After: 60`) while
  PowerShell from the same PC, with the same User-Agent, got 200. Bulk `/products.json` pages trip it first. Every
  request during a block extends it. So: on a 429 the client waits once (Retry-After, max 60 s), retries once, then
  raises `RateLimited`; later requests fail at once; the job stops with "wait at least 30 minutes" (what was read stays
  saved); after a 429, requests are 2 s apart; bulk `.json` pages are always 1.5 s apart. Do not try to evade the block
  (other TLS stacks, fake browser headers). The proper fix is for Lovepop's web/IT team to exempt the tool's
  User-Agent (`config.USER_AGENT`) from the Cloudflare rate limit; suggested to Vi on 2026-11-20.
  Later on 2026-11-20, after Vi waited 1+ hour: a single httpx request still got 429 (body `local_rate_limited`)
  while PowerShell got 200, so it is a standing rule for this client, not a short penalty. Waiting does not help.
  Constructor (`ac.cnstrc.com`) is not affected. Options given to Vi: IT exemption, or read product data through
  the Shopify connector (it needed re-authentication at the time).
  **2026-11-26: the block is gone.** One httpx request to `/collections.json` and one to `/products.json?limit=250`
  both got 200. So it was a long penalty (more than 1 hour, under 6 days), not a permanent rule. Back to reading the
  site directly; the Shopify-connector route is on hold (the connector again needed re-authentication). Keep jobs light
  and don't run several big refreshes back to back.
  **Later on 2026-11-26 it blocked again** (429 on the first request of a scan, after ~10 PDP/asset reads earlier that
  day). Workaround added: `audit.bat scan -c <handle> --offline [--grid-id <constructor id>]` reads the grid from
  Constructor and product data from the local catalog index, with zero lovepop.com requests (Flash Sale badges and
  Personalize flags are not re-read). The real fix is still the Cloudflare exemption for the tool's User-Agent.
  2026-11-27: message to IT drafted (Cloudflare rule/secret header + Odoo read access). `audit.bat check-access`
  = demo for IT (1 tool request vs the same request from PowerShell, plus Odoo file age). Every 429 is now logged to
  `data/logs/rate_limits.log` (time, URL, cf-ray, retry-after, body) as evidence. At 16:00 that day the site answered
  200 again, so the block comes and goes with load.
- Season refresh avoids the bulk JSON pages: the catalog index is only built when missing (no auto-refresh), and the
  Part A lists are read from the live Constructor grid only (`refresh_members(..., shopify=False)`, membership source
  `grid`); the Shopify collection list is read only when the page has no readable grid.

## Done
| Phase | Status |
|---|---|
| 0 Recon, 1 Data layer, 2 Price checks, 3 Name checks | Done, confirmed by Vi |
| 4 Web UI (reviews, Done sign-off, Excel export) | Done, confirmed by Vi |
| 4b Upcoming seasons | Done, Vi's answers applied (see below) |
| 5 Image vs description | Done; Vi reviewed funny-christmas-cards on 2026-11-27: "báo khá đúng những lỗi gặp phải" |

Notable changes since the original spec:
- **Collection product lists = the live page grid.** lovepop.com collection pages render from Constructor.io, not the
  Shopify collection (e.g. `holiday-card-packs` → Constructor `holiday-savings`: 61 products on the page vs 44 in Shopify).
  Scans read the Constructor grid and flag "only on the live page" / "in Shopify but not on the live page"
  (`audit/data.py: live_grid, refresh_members`). Collections scanned before 2026-11-16 need a rescan.
- **Seasons (Phase 4b)** – `audit/holidays.py`, `audit/seasons.py`, `config/seasons.yaml`, `/season/<slug>` pages.
  Vi's decisions (2026-11-19): 90-day window; dates from Google's public holiday calendars (backups: Hebcal,
  Nager.Date Singapore, then computed rules); Christmas in July is its own collection-only occasion on July 25;
  `lunar-new-year` belongs to Lunar New Year, not New Year; Graduations = May 1 – June 30. Details: `docs/SEASONS.md`.

## Collection revenue: removed (2026-11-19)
A revenue feature (per-SKU sales from Lovepop Data, summed per collection, "since live" and "per month" columns,
`/collection-metrics`) was built and then **removed at Vi's request** ("bỏ cái revenue theo collection đi, đơn giản
hóa lại như trước"). The code, tests, command file and UI are gone. Leftovers that nothing reads: the CSVs in
`data/metrics/`, and the `sku_revenue_monthly` table, the `metrics_*` meta keys and the `collections.published_at`
column in the local DB. Do not bring revenue back unless Vi asks.

## Open questions for Vi
- PA8472 vs VB8472 have the same title. VB8472 (`…-offer`) is in the Shopify collection but hidden from the live grid.
  Is it an intentional offer duplicate that should be exempt from the duplicate check?
- LP15753 (Happy Hanukkah Spinning Dreidel Pop-Up Card) is Active + Online Store in Odoo but gone from the site (404).
- Direct Odoo API access instead of file uploads was postponed by Vi ("để từ từ tính sau").

## Phase 5: image vs description (2026-11-26)
- `audit/checks/image_desc.py`, CLI `image-batch` / `image-import`, `/check-images` command, tests in
  `tests/test_image_desc.py`. 232 tests passing.
- Images come from cdn.shopify.com resized by the CDN (`?width=1024`): no Pillow (no wheel for Python 3.15 here).
- Staleness uses a content fingerprint stored with each result (see IMAGE_DESC_CHECK.md), not fetched_at.
- Products with a not-audited configuration show the image row as SKIPPED.
- Trial run: 3 Plushpops in `plushpop-plush-pop-up-greeting-cards` (LP5785, LP5784, LP5463), all PASS.
- Slide-out note (Vi, 2026-11-26): it is the SAS insert with the heart pull tab; a PDP with "Personalize (+$5)" has it.
  The PDP parser now sets `products.personalize` from `<personalize-button>` in the main section (backfilled from the
  HTTP cache: 324 yes / 63 no; the "no" ones are almost all packs). Grading rule in IMAGE_DESC_CHECK.md.
  Confirmed by Vi: `12-days-of-christmas-merry-ornament-set` (Ornament Pack) has the button on the live page, so the
  button in the HTML = the option is shown, also for packs.

- First full run: `funny-christmas-cards` (Vi's pick; 153 products, 646 images; scanned with --offline). Split into
  8 manifest parts checked by parallel subagents, each importing its own `results-part-N.json`. Most products had
  personalize_option = null (PDP not read), so slide-out-note claims without a visible tab are MANUAL; rerun those
  after a normal scan once lovepop.com stops blocking.

## Description checks (2026-11-27)
Vi agreed to automatic text checks; missing Cover/Inside on cards = MANUAL. Built per `docs/DESCRIPTION_RULES.md`
(D1 description present, D2 Cover/Inside on single cards, D3 spelling). Run on the 4 scanned collections.
Vi answered the same day (packs stay MANUAL; exempt product lines; old Lovepop Cards not flagged): see
"Vi's decisions" in DESCRIPTION_RULES.md. 243 tests passing.

## Wreath threshold (2026-11-27)
`wreath_new_min` changed from 5500 to 5000 in config/settings.yaml (edited outside Claude, confirmed by Vi: keep it).
PRICING_RULES.md §0/§3 and `test_wreaths_by_cp_number` updated (CP5048 is now a new wreath, $19).

## Odoo "real time" (asked by Vi 2026-11-27)
Odoo `product_template` is synced to Snowflake daily (`raw.ab_odoo_oms.product_template`, 19,832 rows, last load
2026-11-27 00:05 UTC; ~570 products change per day, 2,748 since the 2026-11-11 export). Readable through the Lovepop
Data connector, but only by Claude, and too many rows to pass through the chat. The app itself can't use the
connectors. Options given to Vi: (1) a read-only Snowflake service account for the app (data team) → daily-fresh
Odoo data with no export; (2) Odoo API key (IT) → real time; (3) keep the file export. The loader is already behind
an interface (`OdooSource`), so either source plugs in without touching the checks. No Odoo19 connector is set up here.

Vi (2026-11-27): "cứ note lại đó, tôi sẽ làm việc sau" – on hold until Vi comes back to it.

## Image runs done (offline scans, parallel subagents)
- funny-christmas-cards (2026-11-26): 153 products – 144 PASS, 1 FAIL, 8 MANUAL. Vi: "báo khá đúng".
- advent-countdown-calendars (2026-11-27): 15 products – 13 PASS, 1 FAIL (PA8393 size copied from Star Wars), 1 MANUAL.
- christmas-light-up-cards (2026-11-27): 163 products (7 already checked) – of 156: 126 PASS, 2 FAIL, 28 MANUAL.
  Biggest finding: 9 "A Child is Born" sentiment sets share a description that mentions a shepherd; the pop-up has none.
- Subagent grading drifts on "minor" mismatches; the prompt now says concrete detail mismatches are MANUAL, and
  Claude re-grades outliers before reporting. Cost ≈ 11–21K tokens per product.

## Bubble sub-collections (2026-11-27)
Vi: the Christmas page shows ~20 round "bubble" links (Religious, Funny, Boxed…) and she wants each audited; they were
missing because "on site" only meant "linked from the home page". Now:
- `parse_collection_bubbles` reads the links in the page's `…__carousel_pinning…` section (empty on pages without
  bubbles). Stored in table `collection_children` (parent, child, position, label, source page/manual). Bubbles of an
  on-site page count as on site (`mark_children_on_site`), show "bubble “X” on parent" on the dashboard, belong to the
  parent's season (`seasonal_collections`), and are listed with their audit status on the parent's collection page.
- Read for free during a normal scan (same cached page as the live grid). Not verified on a real page yet (blocked).
- `config/collection_children.yaml` = Vi's screenshots of the Christmas page, used until the page is read.
- `pop-up-christmas-cards` (the menu's Christmas page) renders Constructor grid `holiday-cards` (1,240 products).
- Scanned offline: the Christmas page + 14 bubbles. Not yet: Religious (3 candidate Constructor grids: 236/240/253
  products) and Star Wars (2 candidates, 10 each) – asked Vi for the product counts shown on those pages.

- Image runs 2026-11-27: Ornaments, Boxed, Bouquets, Disney (219 products after de-duplication across bubbles):
  180 PASS, 2 FAIL (LP8486 Cover copied from LP8485; VB18529 9-pack text says 12 cards with Santa/Nativity),
  37 MANUAL. All four bubbles now fully image-checked. Religious → Advent Calendars / Box Sets & Packs bubbles:
  Constructor grid unknown (their products are all inside Religious).
- Open for Vi: the slide-out note rule ("Personalize (+$5) ⇔ SAS") on **packs**. 9 packs (VB10396, VB10406,
  VB10413, VB6591, VB16985, VB16984, VB16983, VB16992, VB16112) promise a note, show none in the pack images and
  have no Personalize button (packs don't offer it). Graded MANUAL until Vi decides.

## Reports (30 Nov)
`reports/` holds snapshots (EN + VI) of two Claude Docs: the project report for Vi's manager
(https://claude.ai/artifact/F5EDTHX8QjggMSZQ6VSM6b) and the requirements/technical overview for Tech
(https://claude.ai/artifact/Ux3DYor1YmEMrGTBN6JBoD). The live docs are the master copies.
Christmas status on 30 Nov: 25 Christmas collections (main page + bubbles + Religious sub-bubbles), 1,259 unique
products, all auto-checked; 715 still need the image check (519 sentiment sets, 196 others); 11 Christmas-occasion
products are in no Christmas collection; Religious → Advent Calendars / Box Sets & Packs not scanned (grid id unknown).

30 Nov, later: image check of the 196 remaining non-sentiment Christmas products done (batch from
`pop-up-christmas-cards` with the new `image-batch --no-sentiment`; `--handles-file` also added): 166 PASS, 2 FAIL
(LP5754 Inside field has an extra "season"; LP3232 description copied from the Grogu card), 28 MANUAL. All
non-sentiment Christmas products are now image-checked; 519 sentiment sets remain. The Christmas page also lists
non-Christmas products (Kwanzaa, Groundhog Day, Hanukkah Stickerpops, LP15753 Hanukkah, Elsa birthday LP3246,
Seasonal Birds VB8549, Mates For Life anniversary CP5514) – merchandising question for Vi.

30 Nov, end of day: image check made cheaper (600 px default, `--width`; identical images marked `same_as`;
`--only-sentiment`; new `audit.bat image-status`). 249 tests passing. Vi paused before the 519 sentiment sets.
**Image-check state, batch log, sub-agent prompt and next steps: `docs/IMAGE_CHECK_NOTES.md`** (read it after /clear).

## Next steps
0. Image check: see `docs/IMAGE_CHECK_NOTES.md` → Next steps (519 sentiment sets, paused by Vi).
1. Vi's answer on the pack slide-out note rule.
2. Image checks per Christmas bubble, by traffic: Christmas Trees, For Kids, Vintage, Santa, Cute, …
2. On hold (Vi will follow up): Cloudflare exemption; Odoo data source (Snowflake account or Odoo API).
2. Phase 6: pilot on 1–2 collections with Vi; tune rules and false positives.
