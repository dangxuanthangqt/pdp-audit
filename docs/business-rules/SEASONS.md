# Upcoming-Season Priorities

Goal: the dashboard tells Vi which collections and SKUs to check first, based on the occasions coming up in the next ~3 months.

## Rules (confirmed by Vi)
- **Look-ahead window: 90 days** from today (configurable in `config/seasons.yaml`).
- An occasion is listed if its date (or date range) overlaps [today, today + 90 days]. An occasion in progress today (e.g. day 3 of Hanukkah) is still listed.
- **Occasions whose date has passed are not suggested.** For multi-day occasions (Hanukkah, Kwanzaa), "passed" means
  the last day is before today.
- Sort by date, nearest first.
- Example, today = 2026-11-12: Thanksgiving (Nov 26), Hanukkah (Dec 4–12), Christmas (Dec 25), Kwanzaa (Dec 26–Jan 1),
  New Year, Lunar New Year (Feb 2027), Galentine's Day, Valentine's Day, Groundhog Day, Black History Month.
  Día de los Muertos and Diwali have already passed → not shown.

## Holiday dates: fetched live from the web, per year
Vi wants real dates fetched online every year, not a hand-maintained table.
- Build a `HolidayProvider` interface. It returns {occasion, start_date, end_date, source} for a year.
- Preferred source: **Calendarific** (`https://calendarific.com/api/v2/holidays?country=US&year=YYYY`). It covers US national
  holidays and religious/observance days (Thanksgiving, Christmas, Hanukkah, Kwanzaa, Diwali, Lunar New Year, Easter,
  Mother's/Father's Day, St. Patrick's Day, Halloween, Rosh Hashanah, Passover, Eid, Día de los Muertos, Juneteenth…).
  It needs a free API key. Ask Vi to sign up and put the key in a `.env` file (`CALENDARIFIC_API_KEY=`). Never commit the key.
  Verify what the current free tier allows before relying on it.
- No-key fallback (also used to fill gaps): Hebcal API for Jewish holidays (`https://www.hebcal.com/hebcal?v=1&cfg=json&maj=on&year=YYYY`),
  Nager.Date for US public holidays (`https://date.nager.at/api/v3/PublicHolidays/YYYY/US`), and computed rules for the rest
  (Thanksgiving = 4th Thursday of November, Mother's Day = 2nd Sunday of May, Father's Day = 3rd Sunday of June,
  Grandparents Day = 1st Sunday after Labor Day, Easter via `dateutil.easter`).
- Fetch the current and next year (the window can cross New Year). Cache the results in the DB, refresh once a week or with the
  dashboard button "Refresh holiday calendar", and show the source and fetch date.
- If an occasion can't be dated from any source → list it under "Undated occasions – please check" on the dashboard. Don't guess.

## Mapping web holidays ↔ Odoo occasions ↔ collections
`config/seasons.yaml` holds, per Odoo occasion value: the name(s) the holiday sources use, the collection keywords,
and the date type. A first draft is in the repo. Claude Code should verify its holiday names against the actual API responses,
then ask Vi to review it.

Only dated occasions take part. Non-seasonal occasions (Birthday, Any time, Love, Thank You, Sympathy…) are excluded.
The seasons Winter/Spring/Summer/Fall use fixed meteorological ranges, so they come from config, not the web.

## Two parts per occasion (confirmed by Vi)
For each upcoming occasion, the dashboard shows:

**Part A: Seasonal collections.** All collections **active on the site** (linked from the lovepop.com home page: menu,
footer, page body; Vi 2026-11-20) whose title or handle matches the occasion's keywords
(e.g. "christmas", "holiday", "xmas", "stocking-stuffers" for Christmas). The list shows each collection with its
# products, # FAIL/MANUAL, # done, and links to the collection page. "Check all" = every product in those collections.

**Part B: Odoo-occasion SKUs that are NOT in the seasonal collections.** Products active on the Online Store whose Odoo
`x_taxonomy_occasion` = this occasion **and that are not in any Part A collection**. Shown as a virtual collection page
(`/season/<occasion>`) that uses the same PDP list UI, checks, review status and Done button.
- **No overlap (confirmed by Vi):** a product shows in only one part, and the collection wins. If a SKU is in a Part A collection,
  it appears only there, never in Part B.
- Every Part B product carries a visible note **"Not yet in any <occasion> collection"**, shown as an extra check row with
  `MANUAL` status and that reason. It's a likely merchandising gap, so it also counts toward the product's issues.
- Part B needs storefront data for SKUs that may not be in any scanned collection. Fetch it from the catalog index / product
  endpoints by SKU or handle.
- Part A membership must be current, so before computing Part B, make sure every Part A collection's product list is fresh
  (re-fetch any that are stale).

Done and review state is keyed by SKU, so it's consistent across pages.

## Implementation notes (Phase 4b, 2026-11-17; confirmed by Vi 2026-11-19)
- Graduations = May 1 – June 30 (US graduation season), Christmas in July = July 25 (Vi, 2026-11-19).
- **Date sources actually used** (`audit/holidays.py`, configured per occasion in `config/seasons.yaml`; best source wins,
  a disagreeing source is shown next to the date):
  - **Google public holiday calendars** (free, no key; updated 2026-11-19 after Vi asked for one free source): United States
    (Thanksgiving, Christmas, New Year, Valentine's, St. Patrick's, Easter, Mother's/Father's Day, Juneteenth, 4th of July,
    Halloween), Jewish (Hanukkah, Passover, Rosh Hashanah), Islamic (Eid al-Fitr/al-Adha, future dates "tentative"),
    Hindu (Diwali), China (Lunar New Year). "Eve" and "(substitute)" days are ignored.
  - Backups: Hebcal (Jewish) and Nager.Date Singapore (Lunar New Year, Eid, Diwali).
  - Calendar rules (no network) for occasions that no calendar has: Groundhog Day, Galentine's, Kwanzaa, Día de los Muertos,
    Grandparents Day, Black History Month, Pride, Graduations, the four seasons; and as the last backup.
  - Nager.Date **US** is not used: it returns the observed day off (Christmas 2027 → Dec 24, July 4th 2027 → Jul 5).
  - Known difference: Google starts Hanukkah on the first full day (2026-12-05); Hebcal on the first candle (12-04, evening).
- Lookahead stays 90 days (Vi, 2026-11-19). The doc example above lists Galentine's/Valentine's for today = 2026-11-12, but
  Nov 12 + 90 days = Feb 10, so they appear from Nov 15/16.
- Collection matching: whole words of the handle or title (plural "s" allowed), with `exclude_keywords`.
  Vi (2026-11-19): `christmas-in-july` is its own occasion (collection-only, no Odoo value, date July 25), and
  `lunar-new-year` belongs to Lunar New Year, not New Year.
- Part A freshness: lists older than `membership_max_age_hours` (24) are re-read by "Refresh lists & check" on the season
  page (product list + live Constructor grid, no PDP HTML). The dashboard marks Part B counts "approx." until then.
- Part B = active Online Store SKUs (audited configurations) with that Odoo occasion, on the site per the catalog index, in no
  Part A collection. A product whose page returns 404 is treated as no longer on the site until the next catalog refresh.
- Part B check is light (2026-11-20, after HTTP 429s): products are checked from the catalog index (built only when
  missing; "Refresh catalog index" updates it); the PDP page is opened only when the Flash Sale badge is unknown and a
  price result is FAIL/MANUAL. Part A lists are read from the live Constructor grid only (no bulk Shopify JSON pages).

## Dashboard panel: "Priority – upcoming seasons"
At the top of the dashboard, above the full collection list:
```
Upcoming (next 90 days)                                   [Refresh holiday calendar] · source: Calendarific, fetched 2026-11-12
▸ Thanksgiving        Thu 26 Nov 2026 · in 14 days     Collections: 3 (142 PDPs, 9 FAIL, 40% done)   Not in collection (Odoo): 3
▸ Hanukkah            4–12 Dec 2026 · in 22 days       Collections: 1 (…)                            Not in collection (Odoo): 0
▸ Christmas           Fri 25 Dec 2026 · in 43 days     Collections: 12 (…)                           Not in collection (Odoo): 27
▸ Kwanzaa             26 Dec – 1 Jan · in 44 days      …
…
```
Each row expands to the Part A collection list plus a link to the Part B page.
Progress (done %) uses the product-level Done sign-off.
