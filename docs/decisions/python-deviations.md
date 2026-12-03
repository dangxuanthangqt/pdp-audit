# Deliberate deviations from the Python tool

Status: entries 1 to 3 recorded 2026-11-30 (group D fix round); entries 4 to 9 added 2026-12-01 from the group C and D code, each checked against the port and the Python source; entries 10 to 13 added 2026-12-01 with the image check (phase 09); entries 14 and 15 added 2026-12-01 after its review; entries 16 and 17 with the rules cutover; entry 18 added 2026-12-02 with the UI-text fixes; entry 19 added 2026-12-03 with the job-visibility plan; entry 21 added 2026-12-03 with the job-cancel plan. Python is the authority for business behaviour; each entry below is a
user decision to behave differently, with where it lives and how it is tested. Python quirks kept or dropped for parity
are listed separately in `python-bugs-found.md`; changed ported test assertions in `_deviations` of `tests/port-map.json`.

## 1. Holiday calendar refresh is a job, not part of the dashboard render (user decision 2)

| | |
|---|---|
| Python | `seasons.panel` calls `holidays.ensure_calendar` while it renders the dashboard: a stale calendar (never fetched, `calendar_max_age_days` = 7 or more days old, or a needed year missing) is fetched from Google / Hebcal / Nager during the page request and written to `holidays` and `meta` |
| Port | A page render only reads the cache. `lib/season/panel.ts` returns `calendar_stale` (same rule, `calendarStale` in `lib/season/holidays.ts`); the dashboard shows "Lịch lễ cũ" with the button that queues the `holidays` job (`components/features/season/season-panel.tsx`). Only a caller that passes `providers` explicitly (tests, the ported `test_dashboard_panel_offline`) still gets Python's refresh-when-stale |
| Why | A page request must not wait on three outside services or write the database; the worker owns network work and its errors are shown in the job result |
| Tests | `tests/unit/season-extra/season-panel-reads-cache.test.ts`, `tests/unit/pages/season-panel-stale-calendar.test.ts` |

## 2. Migrating the Python database again over data the new app wrote (user decision 1)

| | |
|---|---|
| Python | No equivalent: the cutover copy (`npm run db:migrate-python`, `scripts/migrate-from-python.ts`) is new. Before this decision a rerun copied Python's rows over the target: after a scan in the new app it put back Python's older results (1,071 `check_results` on the tester's run) and could move `catalog_refreshed_at` backwards; a review with the same `updated_at` on both sides was taken from Python |
| Port | A target holding data the new app wrote is refused (exit 2, nothing changed) unless `--force`: any `jobs` row (every scan, check, catalog refresh and Odoo load is a job), a review that Python does not have, that is newer than Python's or flagged "rule wrong", a Done sign-off that Python does not have or that is newer (`lib/migrate/app-written-data.ts`). `--dry-run` lists that data instead of refusing. A write into a target with data always takes a `VACUUM INTO` backup first. Reviews and sign-offs keep the target row unless the source row is strictly newer (ties: target wins). `meta` keys move in freshness groups (`META_FRESHNESS` in `lib/migrate/migration-tables.ts`: catalog, collections, Odoo load, holidays, home-page links): a group keeps the target's values unless the source's stamp is later, so a stamp never goes backwards |
| Why | The migration exists to bring Python's work over once; a rerun must not silently undo work done in the new app |
| Tests | `tests/unit/migrate-extra/migrate-guard-app-data.test.ts`; the earlier newer-review case in `migrate-from-python.test.ts` now needs `force` |

## 3. Every request must name this machine in its Host header (user decision, group D follow-up)

| | |
|---|---|
| Python | The FastAPI app bound to 127.0.0.1 answers pages and API whatever `Host` a request carries, so a DNS-rebinding page could read the server-rendered pages (product data, notes) |
| Port | `proxy.ts` runs before every request (pages, RSC fetches, static files, API; no exclusions) and answers a plain-text 403 unless `Host` is `127.0.0.1`, `localhost` or `[::1]` with any port (`lib/http/loopback-host.ts`, shared with the API guard). API routes additionally require a same-host `Origin` and refuse `Sec-Fetch-Site: cross-site` (`lib/jobs/request-guards.ts`) |
| Why | No login: being reachable only as localhost is the app's only access control |
| Tests | `tests/unit/jobs-extra/page-host-proxy.test.ts`, `tests/unit/jobs-extra/request-guards-host-origin.test.ts`; curl against `next start --hostname 127.0.0.1` |

## 4. An unreadable Shopify list item is skipped and reported, not fatal

| | |
|---|---|
| Python | `refresh_catalog` and `refresh_members` run `normalize_product` on every item of the Shopify list with no handler (`data.py:193`, `data.py:268`). An item without `handle` (`KeyError`) or with a price that is not a number (`_money`, `fetch/parse.py:44-49`, `ValueError`) raises, and the whole catalog refresh or scan ends ("SCAN FAILED: ..."). The grid-only `.js` path already catches `ValueError` (`data.py:293`) |
| Port | `normalizeAll` (`lib/scan/catalog.ts`) skips an item whose shape the Zod schema or the price parse refuses (`UnexpectedShape`) and reports it. Catalog job: a progress line and `skipped` in the result ("Skipped, unexpected shape (n)" in the job panel); `catalog_count` still counts every item the site listed. Scan and season: a `<handle>: <reason> (Shopify collection list)` entry in `htmlErrors` ("PDP pages that could not be read"); the other products are kept (`lib/scan/members.ts`). Any other error still fails the job |
| Why | One odd product on lovepop.com should not block checking the other thousands; the skipped handle is named, so it is not silent |
| Tests | `tests/unit/scan-extra/catalog-guard-and-store.test.ts`, `tests/unit/fetch-extra/product-normalize-shapes.test.ts`, `tests/unit/ui/job-result-display.test.ts` |

## 5. A PDP whose metafields JSON is not an object is that product's error, not a crash

| | |
|---|---|
| Python | `parse_pdp_html` does `json.loads(...).get("metafields", {}) or {}` (`fetch/parse.py:163-169`). Only `JSONDecodeError` is caught. Valid JSON that is not an object (`[]`, `null`, `"x"`), or a `metafields` value that is a non-empty list or a string, raises `AttributeError` on `.get`; `scan_collection` catches only `FetchError` / `NotFound` (`data.py:392-397`), so the exception stops the whole scan |
| Port | A top-level value that is not an object throws in `parsePdpHtml` (`lib/fetch/html-parse.ts`); `parsePdp` (`lib/scan/scan-collection.ts`) turns it into `FetchError("Unreadable PDP page: ProductMetafields JSON is not an object")`, stored as that product's `html_error` and listed in `htmlErrors`; the scan goes on. A `metafields` value that is not an object counts as no metafields. Unreadable JSON still means no metafields, as in Python |
| Why | Same as entry 4: one bad PDP must not end a scan of the rest of the collection |
| Tests | None names this case yet. Checked by hand 2026-12-01 on the port (`parsePdp`): `[]`, `null`, `"x"` give the error; `{"metafields": []}`, `[1]`, `"abc"` give no metafields. The Python side was checked with the same `json.loads(...).get(...) or {}` expression (selectolax is not installed here, so `parse_pdp_html` itself was not run) |

## 6. The Odoo export in use is the newest of the latest upload and the dropped files

| | |
|---|---|
| Python | No upload. `newest_export` takes the newest `*.xlsx` by modification time in `data/odoo/`, ignoring `~$` lock files (`fetch/odoo.py:51-55`); `check-access` says the file is updated by dropping it there |
| Port | Two places: files uploaded on the Sources page (`<data dir>/odoo/uploads/`, recorded in `odoo_imports`) and files dropped in `<data dir>/odoo/`. `currentOdooSource` (`lib/scan/odoo-sources.ts`) uses the newer by file time of the latest `valid` upload and the newest dropped file; a tie goes to the upload (it was validated); a dropped file that crashed the worker loses to the upload and is refused until it changes or `odoo --force` is run. Details: `docs/dev-setup.md`, "Odoo export: worker only" |
| Why | The web app has an upload; keeping Python's "newest file wins" means a hand-dropped export still works and a crashing file cannot loop |
| Tests | `tests/unit/jobs-extra/review-suggestions-server.test.ts` (S5), `tests/unit/jobs-extra/worker-death-recovery.test.ts`, `tests/unit/jobs-extra/odoo-upload-and-load.test.ts` |

## 7. Bulk review needs a status or a note and applies all rows or none

| | |
|---|---|
| Python | `POST /api/reviews/bulk` reads `review_status` as `payload.get("review_status") or None` and always calls `set_review` with it (`web/app.py:137-150`). A request without `review_status` therefore clears the status of every row (and deletes a row that also has no note). Rows with an unknown item, or without `key` or `handle`, are skipped silently, and `updated` is `len(rows)` either way |
| Port | `app/api/reviews/bulk/route.ts` answers 400 "Give review_status and/or note." when the body has neither; `review_status: ""` or `null` is the explicit way to clear. An unknown check item is a 400 from the schema; an unknown handle (404) or a stale `key` (409) is found inside one `BEGIN IMMEDIATE` transaction that covers all rows, so one bad row rejects the request and nothing is written. Max 5,000 rows. A `note` can be set the same way |
| Why | An empty or forgotten field must not wipe reviews; a partial bulk write is worse than a refused one |
| Tests | `tests/unit/views-extra/api-routes.test.ts` ("bulk reviews apply all rows or none") |

## 8. `check-access` compares with the system's own client: curl, or PowerShell on Windows

| | |
|---|---|
| Python | One request with `httpx`, one with PowerShell `Invoke-WebRequest`; on a machine without PowerShell the second line says "could not run" (`cli.py:295-352`) |
| Port | One request with Node `fetch` and the same `User-Agent`, one with PowerShell on Windows or `curl` elsewhere (`lib/jobs/check-access.ts`), both with a 30 s limit. It runs as the `check-access` job, so it never overlaps a scan, and the report lines are the job result (CLI prints them, the Sources page shows them). When the Cloudflare secret header is set it goes on the tool's request only, the report says so, and its value is never printed. The Odoo age line says the file is updated by uploading it on the Sources page |
| Why | The point of the report is "same machine, same moment, same User-Agent"; Python's comparison needs PowerShell, curl gives the same comparison where PowerShell is absent |
| Tests | `tests/unit/jobs-extra/review-suggestions-server.test.ts` (S4), `tests/unit/jobs-extra/job-handlers.test.ts` |

## 9. A catalog refresh with no product list is a failed refresh

| | |
|---|---|
| Python | `_pages` reads `.get(key, [])` (`fetch/storefront.py:58-69`), so an answer without `products` is an empty list. `refresh_catalog` then stores nothing but still sets `catalog_refreshed_at` to now and `catalog_count` to 0 (`data.py:187-196`), which made every product look gone from the site (Part B, peer prices, duplicate titles) |
| Port | An answer without the `products` key (or `null`), or a list of 0 products, ends the `catalog` job `failed` (`CatalogRefreshFailed`, `lib/scan/catalog.ts`): nothing is stored and `catalog_refreshed_at` / `catalog_count` keep their values. The plain list methods of `Storefront` keep Python's behaviour for the ported callers |
| Why | A storefront outage or API change must not look like an empty catalog (follow-up group C) |
| Tests | `tests/unit/scan-extra/catalog-guard-and-store.test.ts` |

## 10. Image batch folder: `ai-queue/<collection>/` with `images/` and `results/`, parts written by the app

| | |
|---|---|
| Python | `build_batch` writes `data/cache/image_batches/<collection>/manifest.json`, the images in `<handle>/w600/NN.ext` next to it, and `results_path` = `<batch>/results.json` (renamed `results-<time>.json` when a new batch starts). Parts for sub-agents come from a split script in IMAGE_CHECK_NOTES.md; they write `results-part-N.json` next to the manifest. `import_results` reads the manifest next to the results file |
| Port | `ai-queue/<collection>/` (project root, `PDP_AI_QUEUE_DIR`): images in `images/<handle>/w600/NN.ext`, results in `results/*.json` (`results_path` = `results/results.json`), and above 15 products the job writes `manifest-part-N.json` itself (the split script's algorithm with n = ceil(products / 25); an empty last part is not written). A new batch also moves a non-empty `results/` aside as `results-<time>/`. The import reads the manifest next to the file, or one folder up for a file in `results/`. Manifest keys, values and layout are Python's (`tests/unit/image-check-extra/manifest-matches-python.test.ts`); the paths differ |
| Why | Plan phase 09: one folder Claude Code may read and write, product folders apart from the manifest and results, no scratch script; old results must not be re-imported by a batch import against a new manifest |
| Tests | `manifest-matches-python.test.ts`, `batch-scope-and-status.test.ts`, `batch-import.test.ts` (all in `tests/unit/image-check-extra/`) |

## 11. Image-check import reads only inside the AI queue, and a batch import is all or nothing

| | |
|---|---|
| Python | `image-import <path>` reads any file; one file per run, all of it or nothing (`ImportProblem`); `str(handle)` of an unhashable handle crashes the validation |
| Port | The job, the CLI and the route accept only a path that resolves inside the AI queue after following symlinks (traversal, absolute paths and links out are refused, `lib/image-check/queue-paths.ts`); the route takes a collection handle and a file name, never a path. A batch folder imports every `results/*.json` in natural order: all files are validated first and one problem anywhere stores nothing; the message lists each file's problems under its name (a single file gets Python's message unchanged). A handle that is not a string is reported as `unknown handle`. A handle that appears in two files of one batch import is not an error: the later file (natural order) wins. An image whose product handle is not a plain Shopify handle is not downloaded (reported in `image_errors`) |
| Why | Security requirement of phase 09 (Claude Code writes the files; nothing outside the queue may be read); the web "Nhập kết quả" imports a whole batch |
| Tests | `queue-paths-guard.test.ts`, `batch-import.test.ts`, `image-jobs.test.ts`, `image-check-routes.test.ts`, `image-cli.test.ts` |

## 12. Prompt version, reviewer feedback and page + bubble batches (additions)

| | |
|---|---|
| Python | None of these: one collection per batch, no record of which prompt graded a result, no way to mark an AI verdict right or wrong |
| Port | `prompt_version` at the top level of `manifest.json` (validators ignore unknown top-level keys) and in `image_checks.prompt_version` on import; "Đúng/Sai" per check in `image_checks.feedback`, kept as history per prompt version, with an accuracy report (`lib/image-check/feedback.ts`); `image-prepare {bubbles: true}` / `image-batch --bubbles` takes a page and its bubbles, each product once. The CLI runs `image-batch` and `image-import` as jobs on the shared queue (like every command but `status` and `export`), refuses `--no-sentiment` with `--only-sentiment` (Python would select nothing) and a `--limit` below 1, and an unscanned collection says `Run: scan -c <handle>` like the `check` job |
| Why | Plan phase 09 (allowed additions: prepare / import on the web, prompt version, Đúng/Sai) |
| Tests | `feedback-accuracy.test.ts`, `prompt-version-and-docs.test.ts`, `batch-scope-and-status.test.ts`, `image-cli.test.ts` |

## 13. A migrated image result without a fingerprint can go stale

| | |
|---|---|
| Python | `is_stale` is false for a result without a fingerprint: such a result (older than fingerprints) never becomes PENDING again |
| Port | The cutover copy fills the new `image_checks.fingerprint` column with the fingerprint recorded in Python's result when there is one (a result already out of date in Python stays out of date), else with the fingerprint of the product as migrated, recomputed by `lib/image-check/fingerprint.ts`; the next change of images or text then marks it PENDING. On the golden database every result carries its fingerprint and 742/742 recompute to the stored value |
| Why | Follow-up of the group A review: the column is new, so it is computed at migration, never left empty |
| Tests | `tests/unit/image-check-extra/migrate-image-fingerprint.test.ts`; with `PARITY_PYTHON_DB`, `tests/unit/signoff-extra/python-db-fingerprints.test.ts` and `tests/unit/migrate-extra/migrate-golden-db.test.ts` |

## 14. A cached image is reused only for the URL it came from

| | |
|---|---|
| Python | `_cached(stem)` reuses `<handle>/w600/NN.ext` whatever the product's image URL at position NN is now (Python bug 7 in `python-bugs-found.md`) |
| Port | File names, folder layout and `manifest.json` are Python's. New: `<handle>/w600/sources.json` maps each `NN` to the URL its file was downloaded from. A file is reused only when the product's URL at that position is equal to the recorded one; a different URL, or a cache without `sources.json` (older batches), downloads again and replaces the file. The sidecar is written after each download |
| Why | Group E review: a re-prepared product must be graded on its current pictures, not the old ones |
| Tests | `tests/unit/image-check-extra/image-cache-sources.test.ts` (fails on the old code) |

## 15. Image downloads are https from allowed hosts, with a size cap

| | |
|---|---|
| Python | Any URL in `image_urls` is fetched, redirects followed, body read whole |
| Port | Only https, and only from the hosts in `PDP_IMAGE_HOSTS` (comma list, default `cdn.shopify.com`; all 38,012 stored URLs are on it). Redirects are followed by hand, at most 3, and every hop is checked. An image over 15 MB is refused: by `content-length` first, then while streaming. A refused URL is not retried and shows in the batch's `image_errors` like any download problem: `could not download <url>: refused (<reason>)` |
| Why | Group E review: nothing should make the server fetch an arbitrary address because a stored URL changed |
| Tests | `tests/unit/image-check-extra/image-download-guard.test.ts` |

## 16. The app runs on the rules in its database, not on the rule files (plan 261201-1055 phase 06)

| | |
|---|---|
| Python | Every check, scan, season page, Odoo load and catalog refresh reads its YAML file under `data/rules/` or `config/` when it runs: an edit takes effect at once. A broken file stops what reads that file only. `views.data_status` lists the rule files with their modification time |
| Port | The rules live in the app database (phase 03 tables). Until the cutover the 9 Python copies are imported into it as `python-sync` change sets: `npm run rules:sync`, and by the app itself when the copies of a new build differ (lazily once per process in the web app and the CLI, at worker start, in `npm run db:migrate`). A change made in Python reaches the app only through that import. The import is all or nothing: one blocking issue in any unit (e.g. one bubble twice under a parent) refuses the whole import, the tables keep the last good rules and `RULES_STALE` stops the checking jobs (scan, check, season refresh) with a Vietnamese message; the Odoo load, the season pages, the holiday job and the catalog job keep using the last good value of their own unit (`shared/odoo-columns`, `shared/seasons`, `shared/collection-children`), the banner stays visible. Each of these jobs is blocked by a blocking issue of its own unit only, as each file was on its own before. With no rules at all (`RULES_EMPTY`) or rules written by a newer app (`RULE_SCHEMA_TOO_NEW`) there is no last good value: the Odoo load, the season pages, the holiday job and the catalog job refuse too, with the same message (before: a missing or broken seasons or Odoo column file stopped its readers the same way; a missing bubble file meant no manual lists, a broken one stopped the catalog job). `DataStatus.rules` is one row "Quy tắc (CSDL) · phiên bản N" (time of the last change set; the error lines `<unit> › <path>: <message>` while the checks are blocked), plus a row without error while the retired `PDP_COLLECTION_CHILDREN_FILE` is still set (it is also logged once at start; the manual bubble lists are `shared/collection-children`). `GET /api/rules` returns `{ rules: { version, lastChange, issues } }` instead of the file list (only tests read it); `?name=` returned one Python copy as text until the cutover; since then it is ignored (entry 17). `compare:python` compares stored results only and is not affected |
| Why | Controller decisions 2026-12-01 (1: retire the bubble-file variable, not silently; 4: `RULES_STALE` blocks the checking jobs only) and the phase 05 review (pre-write validation all or nothing: before the cutover the developer runs `rules:sync` / `rules:check` first and sees the problem; after it, edits are checked unit by unit with `validateUnitChange`) |
| Tests | `tests/unit/rules/{load-all-rules,load-all-rules-cache,rules-per-unit-jobs,app-rule-source,ensure-rules-seeded}.test.ts`, `tests/unit/views-extra/{data-status-rules-row,rules-route-error-keys}.test.ts`, `tests/unit/sources-extra/odoo-columns-from-rules-unit.test.ts`, `tests/unit/packaging-extra/rules-at-process-start.test.ts`, `tests/unit/migrate-extra/migrate-keeps-rule-tables.test.ts`, `tests/e2e/support/rules-imported-at-start.ts`; until the cutover the equivalence gate (removed with the copies) and since then `tests/unit/rules/rule-files-load.test.ts` (the compiled seed against `python-parsed-rules.json`) and parity 1651/1651 prove the checks get the same rules |

## 17. Since the rules cutover the app database is the only source of the rules (plan 261201-1055 phase 09, 2026-12-02)

| | |
|---|---|
| Python | The rule files under `data/rules/` and `config/` are the rules; `odoo_fields.SKIP_CONFIGURATIONS` is a list in code; a missing Odoo column says `Check config/odoo_columns.yaml.` |
| Port | Decided by the maintainer on 2026-12-02. (1) No sync from the Python files any more: the 9 copies, `rules:sync`, `rules:check` and the importer are gone; an empty database is seeded from `rules/rules-seed.json` (the rules exported at the cutover), a database holding rules is never touched. (2) The skip list is derived from the product types with `audited: false` (`lib/rules/skip-configurations.ts`); for the seed it is exactly Python's six configurations, so no result changes; `SKIP_LIST_MISMATCH` is removed (it cannot happen). (3) `PACK_KEY_OVERLAP`, `CARD_BOUQUET_DUPLICATE` and `ODOO_COLUMN_DUPLICATE_HEADER` block the checks (none occurs in the seed); `RULE_WITHOUT_DECISION` is a warning for entries changed in the app since 2026-12-02. (4) `OdooColumnError` ends with `Check the Odoo columns on the Rules page (Shared settings, /rules/shared#shared-odoo-columns).` instead of naming `config/odoo_columns.yaml`, which no longer exists. (5) the N6 recipient reason for an Odoo label without aliases says `Odoo Recipient '<label>' is not in the recipient list on the Rules page (Shared settings)` instead of naming `config/recipient_aliases.yaml` (no row of the golden data has it, so parity is unchanged). (6) `GET /api/rules?name=` serves no file (the copies are gone) and the "original rule files" block of `/rules/history` is removed. (7) `db:rollback-rules` refuses unless `--force --export <file>` names an `npm run rules:export` file of the current rules version |
| Why | After the cutover the rules are edited in the app only; a file name the user cannot open, or a second list of skipped configurations, would mislead. The waived entry conditions (parallel-run log, written confirmation) are the maintainer's call |
| Tests | `tests/unit/rules/{ensure-rules-seeded,rules-seed-file,skip-configurations-from-rules,rule-without-decision-after-cutover,issue-severity,rules-export-cli-real-process}.test.ts`, `tests/unit/checks-extra/checks-skip-what-the-rules-do-not-audit.test.ts`, `tests/unit/rules-edit/skip-list-edits-can-apply.test.ts`, `tests/unit/sources-extra/{odoo-loader-edge-cases,odoo-columns-from-rules-unit}.test.ts`, `tests/unit/naming/naming-recipient-license-duplicates.test.ts`, `tests/unit/db/rules-rollback.test.ts`, `tests/unit/views-extra/rules-route-name-is-not-a-path.test.ts`, `tests/e2e/odoo-upload.spec.ts`; parity 1651/1651 unchanged |

## 18. The two rule sentences that named a file path no longer name it (UI-text fixes, 2026-12-02)

| | |
|---|---|
| Python | The `image_desc` row's rule text is `Images match the title, description, Cover/Inside and configuration (docs/IMAGE_DESC_CHECK.md)` and the `season_gap` row's is `Odoo occasion is this season, but the product is in none of its collections (docs/SEASONS.md)`; both show in the check table and in the Excel export |
| Port | Decided by the maintainer on 2026-12-02 (UI-text fixes, row 19, question 3). The sentences are the same without the trailing path: `IMAGE_RULE_TEXT` in `lib/views/image-row.ts` and `seasonGapRow` in `lib/views/product-view.ts`. `docs/spec/04` section 10 and `docs/spec/05` section 8 say so. The golden Excel shape `tests/fixtures/golden/excel-shape.json` (and its size and sha256 in `MANIFEST.json`) was edited the same way, so the `PARITY_PYTHON_DB` workbook comparison still compares like with like; no stored check result carries these two sentences |
| Why | A file path the user cannot open is noise in a column read by people; the path named the Python repo's docs, which the app does not ship |
| Tests | `tests/unit/views-extra/rule-text-has-no-file-path.test.ts`; with `PARITY_PYTHON_DB`, `tests/unit/views-extra/excel-shape.test.ts` |

## 19. A running scan writes a JSON progress message, not "[i/n] handle" lines (plan 261203-0019, 2026-12-03)

| | |
|---|---|
| Python | The scan reports each product as the text line `  [i/n] handle` (through `progress`); that text is what a job's `progress_message` holds and what `-v` prints |
| Port | `scanCollection` has an optional `onItem` callback; the scan handler (`worker/jobs/scan.ts`) uses it to write, per PDP, JSON `{v:1, handle, sku?, title?, source: cache\|network, outcome, done, errors, flash_sale, not_in_odoo}` into the existing `jobs.progress_message` (no migration) together with the count and total. Without `onItem` the `[i/n]` line is still produced. Other job types keep plain strings. `lib/jobs/scan-progress-detail.ts` validates the JSON on read; the UI shows it (job strip, collection-page panel, Sources history as `handle · Xong N`), and `cli scan -v` rebuilds the old `  [done/total] handle` line from it (`verboseProgressLine`, `lib/jobs/cli-runner.ts`). A text message written after the first PDP repeats the PDP count instead of resetting the bar to 0 |
| Why | The UI needs the product being scanned and the running counters (see the job strip in `design-system.md`); parsing them out of a text line would break on any wording change. Scan results, the 2 requests/s limit and the one-job-at-a-time queue are unchanged |
| Tests | `tests/unit/scan/scan-collection-on-item.test.ts`, `tests/unit/jobs-extra/{scan-progress-detail,scan-job-progress-detail,cli-verbose-progress-line}.test.ts`, `tests/unit/pages/job-result-panels.test.ts` |

## 20. No offline scan (plan 261203-0231, 2026-12-03)

| | |
|---|---|
| Python | `scan --offline [--grid-id]` lists a collection from the Constructor grid and takes the product data from the catalog index, with no lovepop.com request; used while Cloudflare blocks the tool |
| Port | The `scan` job and the CLI have no `offline` / `gridId`: the check button, the "Offline" box on Data sources and the CLI flags are gone. A scan job queued before this change runs if it is online and fails with "Offline scans were removed" if it was offline (`withoutRemovedScanKeys`, `lib/jobs/job-types.ts`). The list-only `members` job (image check) keeps `membersOffline` |
| Why | User decision: the feature is not wanted. While lovepop.com blocks the tool the answer is to wait (banner, guide) |
| Tests | `tests/unit/jobs-extra/removed-offline-scan-payload.test.ts`; `scan-extra/offline-scan-parity.test.ts` removed; `tests/e2e/jobs-429.spec.ts`; `tests/e2e/done-reopen.spec.ts` re-checks through the `check` job |

## 21. A job can be cancelled (plan 261203-0211, 2026-12-03)

| | |
|---|---|
| Python | No cancel: a started scan or catalog read runs to the end (or until the process is killed) |
| Port | A waiting job of any type, and a running `catalog`, `scan`, `check`, `season` or `image-prepare` job, can be cancelled from the job strip; it ends as `failed` with `error = 'cancelled'` and is shown as "Đã huỷ". An operations feature, not a business rule: no check, scan or catalog result changes. Reasons, the stop mechanism and the types that cannot be cancelled: `job-cancel.md` |
| Why | One long job blocked the single-job queue and the only remedy was stopping the worker |
| Tests | `tests/e2e/job-cancel.spec.ts`; unit tests listed in `job-cancel.md` |
