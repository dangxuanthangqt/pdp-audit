# Parallel run log

While both tools run side by side, compare their results once a day and write one line per day below. The cutover
(`docs/cutover-checklist.md`) needs every day to be "0 differences" or explained.

## Rules of the parallel run

- Two separate databases: the Python tool keeps `lovepop-pdp-audit\data\audit.db`, the new app uses its own
  `pdp-audit-web\data\pdp-audit.db` (migrated once with `npm run db:migrate-python`).
- Only one tool talks to lovepop.com at a time (two at once means HTTP 429 blocks for both). Python stays the tool that
  scans online; the new app scans offline (`npm run cli -- scan -c <collection> --offline`, or re-checks with
  `npm run cli -- check -c <collection>`) or runs online only when Python is closed.
- Vi keeps working in the Python tool. Reviews and Done typed in the new app during this period are test data: at the
  cutover the Python data is migrated again (see the migration guard in the checklist).

## How to compare (every day, about one minute)

In a terminal opened in `pdp-audit-web`:

```
npm run compare:python
```

It reads `..\lovepop-pdp-audit\data\audit.db` (other place: `-- --python <file>`) and the app database (other place:
`-- --app <file>`) and writes neither, so the Python tool may stay open. The Python database is read from a temporary
copy (with its `-wal`, so rows not yet checkpointed count too): no file in the Python folder is created or changed.
It prints, per collection, how many check rows are FAIL, MANUAL and NO_REFERENCE in each database, the totals, then
each cell that differs with the products and checks involved (`handle · check`, first 10; `-- --details 50` shows
more). Exit code 0 = same, 1 = differences, 2 = a file could not be opened.

What it counts: check results (one row per product and check), Done ignored, so a product marked Done in only one tool
is not a difference. Results of products in no collection are under `(no collection)`.

Usual reasons for a difference, to write in the log:

- **New data**: one tool scanned the collection later (the site, the Odoo export or the catalog changed in between).
  Re-check the collection in the new app (`npm run cli -- check -c <collection>`) and compare again.
- **Rule changed on purpose**: a YAML rule was edited in one tool only (rules must be the same file in both).
- **Not explained**: a bug. Keep the output, tell the maintainer; this blocks the cutover.

## Log

Result: "0" or the number of differing cells. Totals: FAIL / MANUAL / NO_REFERENCE of Python vs the app.

| Date | Result | Totals (Python vs app) | Explanation of each difference | Who |
|---|---|---|---|---|
| 2026-12-01 | 0 | 156/696/112 vs 156/696/112 | Dry run by the maintainer on a copy of the golden snapshot migrated into a test folder, after the app re-checked `holiday-card-packs` itself (63 products): same rows | maintainer |
| 2026-12-01 | 14 (= before the switch) | 156/696/112 vs 158/749/115 | Rules switch check (plan 261201-1055 phase 06), on copies only: a frozen copy of the Python DB vs one app backup re-checked in all 38 collections with the rule files (before) and with the rules in the database (after, on a fresh copy of the same backup): the same 14 cells both times, and the 28,305 stored check rows are identical row by row. The 14 were already there before the switch (the app re-checked, Python's stored rows were not re-run), so the switch adds none | developer |
| | | | | |
