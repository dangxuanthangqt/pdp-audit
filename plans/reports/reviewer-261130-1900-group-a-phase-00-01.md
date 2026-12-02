# Review: Group A (phase 00 golden fixtures + phase 01 scaffold/SQLite/worker)

Verdict: **APPROVE WITH FIXES** · Score **7.5/10** · Status: DONE_WITH_CONCERNS

## Scope
- Repo `pdp-audit-web`, 6 commits `5d1d070..b5f69c2`, 127 tracked files (greenfield, whole tree read).
- Read in full: `lib/db/*`, `lib/db/schema/*`, `0000_init.sql`, `worker/*`, `tests/unit/db/*`, CI, `.npmrc`, `.gitignore`, `scripts/python/*`, committed fixtures (sampled + grep-scanned).
- Compared against `audit/db.py`, `audit/holidays.py`, `audit/signoff.py`, `audit/checks/image_desc.py`, `audit/data.py`, and the real `data/audit.db` (read-only copy in scratchpad).
- Ran: `npm test` 28/28 pass (2.2 s), `tsc --noEmit` clean, `eslint .` 0 findings, `npm audit --omit=dev` 2 moderate (exceljs -> uuid, not reachable). Did NOT run `next build`, CI, Windows.
- Reproduced finding W1 with a throwaway script in scratchpad (not in repo).

## Assessment
Solid, careful scaffold. Atomic claim is correct, WAL/migration races are handled and tested with real threads, error messages do not leak, secrets are clean. Phase 00 exporters call the real Python functions (not re-implementations), fixtures are deterministic (244 files identical over 2 runs, MANIFEST hashes verified 244/244 match), 249 pytest ids, 742/742 image fp, 8,257 x 17 = 140,369 golden rows.
No critical. Four warnings should be settled before phase 03/04 write more code on top: stale recovery semantics, SKU-as-PK collision handling, timestamp convention, committed sample coverage. Windows gate (plan step 11) is not met yet (documented as "not run").

## Critical
None. No secrets, no revenue data, no SQL string concatenation, no swallowed errors found.

## Warning

**W1. Stale recovery on every tick can fail a LIVE job and allow two jobs at once** — `worker/index.ts:67`, `lib/db/jobs-repo.ts:64`, `worker/index.ts:42-49`
- Blueprint says recover "khi Worker khởi động lại"; code recovers before every claim. Heartbeat is a `setInterval` on the same event loop as the handler, and better-sqlite3/cheerio/exceljs are synchronous, so a long sync step starves it.
- Reproduced (scratchpad `stale/stale-demo.mts`): worker A blocks 1.5 s with staleMs=300; worker B ticks -> `marked 1 stale running job(s) failed`, B claims job 2 and runs it while A is still executing (running count = 1 after A was failed, A's handler still alive), A finishes and `completeJob` returns false, result silently discarded (no log).
- Real trigger: second `npm run worker` terminal, or on Windows an orphaned old worker after window close (SIGTERM does not exist there) next to a new one. Single-worker case is unaffected: with one worker every `running` row at tick time is already dead.
- Fix (smallest): (a) `setProgress` also writes `heartbeat_at = now` (a handler that reports progress is alive even if the loop never yields); (b) recover only at worker startup, not in `tick()`; (c) make worker a singleton (lock file `PDP_DATA_DIR/worker.lock` with pid, or `meta` row) so "running at startup" is provably dead; (d) `touchHeartbeat` returns `changes`; when 0, abort the job's signal and log "job was failed externally". Also removes an idle write-statement every 2 s.
- Add test: live worker with starved heartbeat is not failed by a second worker.

**W2. `products.sku` PK + `handle` UNIQUE: a single collision aborts a whole refresh transaction** — `lib/db/schema/catalog.ts:7,36`, `:60-65`
- Python PK = handle, `sku` non-unique (`db.py:46,ix_products_sku`). Real data today: 8,257 distinct SKUs, 0 empty, 0 duplicate, so no current breakage. But Shopify allows duplicate/edited SKUs; `ON CONFLICT(sku)` upsert then hits `UNIQUE(handle)` (SQLite handles only one conflict target) and throws inside `data.py`-style `with conn:` batch -> scan/refresh fails. Same for `collection_products` PK(collection, sku) when two handles share a SKU.
- When a product has no SKU, `sku` stores the handle, so the real SKU is lost and `prod["sku"]` fed to Odoo lookup/checks differs from Python (`signoff.product_key = sku or handle` keeps both).
- Fix: phase 03 upsert must be "find by handle, then update/insert" inside one transaction, with an explicit collision policy (report + skip, or key = handle for the colliding row) and a test with two handles sharing a SKU. Add `collection_products.handle` (Python joins by handle: `seasons.py:100,150`, `views.py:281,337`; `members_offline` has only handles). Consider keeping a nullable `real_sku` or documenting that `sku` == product_key.

**W3. Two timestamp conventions** — `lib/db/jobs-repo.ts:5` (`toISOString()` UTC with `.000Z`) vs Python `db.now_iso()` = local naive `YYYY-MM-DDTHH:MM:SS`
- Python compares ISO strings lexicographically (`last_seen_at >= catalog_refreshed_at`, `in_catalog`). Mixed formats in one column (migrated rows + TS writes) compare wrongly ("...T10:00:00" < "...T10:00:00.000Z" for the same instant; local vs UTC shifts hours). Plan open question #1 (timezone) is already unresolved.
- Fix before phase 03/05 add writers: one helper for all non-job columns. Recommended: match Python (local naive seconds, `PDP_TIMEZONE`) for parity and trivial migration; keep UTC only for `jobs` and document it. Or UTC `Z` everywhere + converting migration. Pick now.

**W4. Committed golden sample is almost all PASS** — `scripts/python/_sample.py:6,10`; `tests/fixtures/golden/check-results-sample.jsonl`
- 84 products picked by `sha1 % 100`: 0 FAIL rows (full set has 236 FAIL, 989 MANUAL, 57 NO_REFERENCE), `name_duplicate`/`name_format`/`price` etc. 100% PASS. `large/` is gitignored and needs Python + the live DB, so CI (ubuntu/windows) and any fresh clone can only run phase 04 parity against this sample; failure paths would pass vacuously.
- Fix: stratified sample: for every (check_item, status) include >= 2 products (about 100-150 products), deterministic by sorted handle. Same for `product-inputs-sample.jsonl` (keep paired by handle).

**W5. Odoo `data` JSON cannot keep int vs float; breaks fingerprint parity for migrated Done rows** — `lib/db/schema/odoo.ts:9`
- Census (`odoo-parse-summary.json`): `retail_price` = 18,987 int + 212 float. Python `json.dumps` writes `19.0` vs `19`; `JSON.parse` in Drizzle `mode: 'json'` loses it. `retail_price`, `compare_at_price`, `original_msrp`, `unit_count` are in `signoff.ODOO_FIELDS`. 212 SKUs would hash differently, so migrated Done sign-offs (currently 0 in DB, but Vi may add during parallel run) re-open with "content changed".
- Same for `products.price`/`compare_at_price`: REAL column is always float in Python (`19.0`), so TS fingerprint must format these two fields as Python floats by name, not by value (good that the column is REAL; document it).
- Fix (phase 02/06 decision, record now): either accept one-time re-open for those 212 SKUs and say so, or store a `__types` map in `odoo_products.data` at import (from exceljs cell type is not enough, openpyxl int/float comes from cell storage) and format via `lib/py-compat`. Fixtures already carry `python_types`/`$float`, so the test exists.

**W6. Worker entry guard can silently skip `main()` on Windows; CI never executes the entrypoint** — `worker/index.ts:130-131`
- `import.meta.url === pathToFileURL(path.resolve(argv[1])).href`: drive-letter case / 8.3 path / symlink differences make this false and the process exits 0 with no output. CI only imports `createWorker`. The Windows smoke gate (step 11) "worker claim noop" is the thing untested.
- Fix: move `main()` into `worker/main.ts` (no guard), keep `worker/index.ts` pure; add a required-suite smoke test: spawn `tsx worker/main.ts` on a temp `PDP_DATA_DIR`, enqueue `noop`, wait for `done`, send SIGINT, assert exit and no `running` row. Runs in the CI matrix and answers the Windows gate.

**W7. Public client tokens committed in HTML fixtures will trip secret scanners** — `tests/fixtures/golden/html-samples-small/{pdp,collection}/*.html`
- Contains Constructor keys (`key_D53keJMnb9agdOxE`, `key_f22uBQizRQevSdsT`, `key_PrdrkFcQbkkCM50D`) and Shopify storefront `"accessToken":"1530b5071e813cda77ca0910d2584808"`. These are public by design (served to every browser) so not a leak, but GitHub push protection/gitleaks may block or alert, and plan lists "duyet Constructor public key (IT)" as an open IT item.
- Fix: replace with fixed placeholders in the committed copy only if the parsers do not read them (note: `constructorKey` is read by `parse_collection_grid_config`/synthetic `collection-key-in-script-only`; keep that one synthetic), or add `.gitleaksignore` + a README line stating they are public page tokens. Decide before first push to a remote.

**W8. MANIFEST.json lists the 180 gitignored `large/` files** — `scripts/python/run-all.py:61-63,83`
- A fresh clone has MANIFEST entries for files that do not exist, so a manifest verifier cannot pass; hashes of internal-data files are also published. Fix: write `MANIFEST.json` (committed set) and `large/MANIFEST.json` (ignored), and add `source_db` identity (sha256 of the VACUUM copy or `catalog_refreshed_at`) so a regenerated set can be told apart from a different DB snapshot. `make_db_copy(force=True)` copies the LIVE db every run, so `--twice` can differ if Vi scans in between.

## Suggestion
- S1 `lib/db/schema/catalog.ts:11,13,23,34`: `price_cents`, `compare_at_cents`, `front_text`, `fingerprint` do not exist in Python and are derivable (`content_fingerprint`, `front_text()`, `round(price*100)`). Redundant derived columns drift; `fingerprint` is ambiguous next to `signoffs.fingerprint_hash` and `image_checks.fingerprint`. YAGNI: drop until a reader needs them, or comment each.
- S2 `lib/db/pragmas.ts:36`: `foreign_keys=ON` while the schema has zero FKs (docs claim it as a safeguard). Either keep (harmless) and stop implying integrity, or add FKs where valid (`collection_children`, `collection_products.collection` -> `collections`).
- S3 `lib/db/schema/results.ts:18`: `ix_check_results_status` (5 distinct values over 140K rows) is nearly useless; summary queries filter by check_item + status. Use `(check_item, status)`.
- S4 `worker/index.ts:39-41`: `getJob` and `runningId` set before the `try`; if `getJob` throws after claim, job stays `running` until stale cutoff (blocks queue up to 60 s). Move inside `try/finally`. Also `claim` could `RETURNING *` and skip the second read.
- S5 `worker/index.ts:122-123`: Windows never emits SIGTERM; add `SIGHUP` (console close) and `SIGBREAK`. `stop()` inside the signal handler can throw on SQLITE_BUSY -> wrap in try/catch and still abort.
- S6 `lib/db/migrate.ts:20-36`: no pre-migration backup. Migrations auto-run from the web request path and the worker. Before applying a pending migration to a non-empty DB run `VACUUM INTO data/backups/pre-migrate-<ts>.db` (blueprint backup uses the same primitive). Drizzle is forward-only: red flag "migration without rollback" is acceptable for 0000_init, not for 0001+.
- S7 CI: add `timeout-minutes`, `concurrency: cancel-in-progress`, pin actions by SHA, a schema-drift gate (`npx drizzle-kit generate` then `git diff --exit-code`), and a lockfile allowlist for `hasInstallScript` packages (currently exactly 4: 2x esbuild, esbuild 0.28, fsevents) because `ignore-scripts=true` makes new install scripts silent.
- S8 `drizzle.config.ts:6-13`: explicit schema file list; a new schema file silently omitted from migrations. The existing 13-table test catches only the current set. Use a glob excluding `index.ts` if drizzle-kit accepts it, else test `Object.values(schema)` vs `sqlite_master`.
- S9 `.gitignore`: add `*.db`, `*.db-wal`, `*.db-shm`, `*.sqlite*`, `*.xlsx` (Odoo exports), `scripts/python/.venv/`. A VACUUM copy (`GOLDEN_SCRATCH` pointed inside the repo) contains `sku_revenue_monthly`. `/*.csv` + `**/*revenue*.csv` miss e.g. `foo/sales.csv`; prefer `*.csv` with an allow-list.
- S10 `lib/db/paths.ts:4,16`: migrations dir is cwd-relative. Fine for `npm run`; phase 10 packaging (`Start PDP Audit.bat`, standalone output) must `cd` to the app root or trace `lib/db/migrations`.
- S11 `product-inputs-sample.jsonl` carries Odoo `record_id`, `launch_date`, `license_property_old`. Not sensitive (no cost/margin/vendor/revenue; grep clean) but unnecessary; drop `record_id` from the committed slim sample if the private repo may become shared.
- S12 `app/api/health/route.ts`: fine now. Forward note for phase 05/06: state-changing POSTs on 127.0.0.1 with no auth are open to cross-site requests and DNS rebinding from any browser tab; validate `Origin`/`Host` there, and keep `--hostname 127.0.0.1`.
- S13 `exceljs` pulls vulnerable `uuid` (moderate, buf-bounds, not reachable in this use); `npm audit fix --force` suggests a breaking downgrade, ignore; track.

## `.npmrc ignore-scripts=true`
- Upside: blocks install-time code execution from the whole tree (supply chain) and removes the node-gyp/MSVC need on Windows.
- Checked against lockfile: only esbuild (x3) and fsevents have install scripts. esbuild's postinstall is only an optimisation (platform binary comes from `@esbuild/<platform>` optional deps; tsx/drizzle-kit run OK, tests pass here). `next` SWC = optional platform packages, no script. Playwright never downloads browsers from npm install anyway; `npx playwright install` is already documented. fsevents ships prebuilt.
- Cost: `npm run`/`npm test` still run, but pre/post hooks (`pretest`, `prebuild`) and any future dependency postinstall are skipped silently. Mitigation in S7.
- Plan said better-sqlite3 `^12`; repo pins `13.2.0` exact, which is what the plan's own step 2 asked for after verification. Good.

## Edge Cases Turned Up
- Real DB: 8,257 products, 0 duplicate/empty SKU, all `price` typeof real, 0 orphan membership/check/image rows; 271 reviews, 3 with notes, 0 signoffs.
- Python live DB has `collections.published_at` and `sku_revenue_monthly` that the new schema drops (allowed by plan; good for privacy).
- `claim` is atomic: a write statement opens as a write transaction, so busy_timeout applies (no read-to-write upgrade BUSY_SNAPSHOT). Both 100-round tests pass; the thread test is sound.
- `failStaleJobs` string-compares ISO strings; correct only while every `jobs` timestamp is `toISOString()` (true today).
- Queue is blocked up to 60 s after a crash (NOT EXISTS running until stale); acceptable, becomes immediate with W1(b)/(c).
- `handler` that ignores `signal` keeps the process alive after SIGINT (job already marked `stopped`); second signal exits 1. OK, phase 05/09 handlers must honour the signal.
- Phase 00 fixtures lack a real Flash Sale PDP, a real bubble page and a no-grid collection; covered by 22 synthetic pages whose expected values come from the real Python parsers, so they prove parser parity on that markup, not that the markup matches lovepop.com. README states this; keep the `synthetic/` prefix in every parity test name.
- Sample/golden floats: `$float` tagging and `python_version 3.12.9 / unicode 15.0.0` recorded in `pycompat-cases.json` (Node 24 ICU is newer: expect a few casefold/`\w` deltas; the battery is the right place to catch them).

## Done Well
- Exporters import and call the real Python (`runner.build_*_checker`, `data._product_dict`, `signoff.fingerprint`, `content_fingerprint`, `RuleProvider`); only the spelling `rebuild_unknown` is a re-implementation and it is verified against the real `SpellChecker` for 9,348 tokens + 64 edge words (0 mismatches).
- Read-only discipline: `mode=ro` + `VACUUM INTO` copy, `PYTHONDONTWRITEBYTECODE`, bytecode off, in-memory DB for holidays, fixed `today`s, gzip mtime 0, sorted keys; 2-run identical hash proven in log.
- Privacy: `large/` ignored and actually ignored (`check-ignore` verified); no revenue/cost/vendor in committed fixtures; `excel-shape.json` review notes are empty; `sku_revenue_monthly` never exported.
- DB layer: WAL switch retry, migration race retry with "already applied" shortcut, `globalThis` cache with `open` check, lazy open so `next build` never touches the file, in-memory option, tests cover racing first-open of two processes.
- Job guards: `completeJob/failJob/touchHeartbeat` only act on `running`, so a stopped/recovered job is never overwritten; CHECK constraints on statuses; no `any`/`ts-ignore`/`eslint-disable` anywhere (grep), `noUncheckedIndexedAccess` on; every file under 200 lines.
- Health endpoint returns a generic error, logs the detail server-side; dev/start bound to 127.0.0.1; `.env*` ignored with `.env.example` tracked and empty.

## Plan acceptance (phase 00 / 01)
| Criterion | Status |
|---|---|
| P00 pytest ids = 249 | met (249 lines) |
| P00 >= 8,000 products x 17 checks | met (8,257 x 17 = 140,369) |
| P00 742/742 image fp | met (0 mismatches) |
| P00 run-all twice same sha256 | met (log: 244 files identical) |
| P00 >= 30 PDP / >= 10 collection / >= 10 js with Flash Sale and bubble variety | partly: 41 PDP, 13 collection, 12 js; no real Flash Sale/bubble/no-grid, 22 synthetic (disclosed) |
| P00 committed set small, `large/` ignored | met; MANIFEST references large (W8); sample not stratified (W4) |
| P01 13 tables, WAL, busy_timeout, pragmas | met |
| P01 100-round claim race, one winner | met |
| P01 stale recovery "when worker starts" | deviates: every tick (W1) |
| P01 SIGINT/SIGTERM mark stopped | met on POSIX; Windows signals see S5 |
| P01 `git status` shows no data/ or csv | met |
| P01 `npm ci` + typecheck + lint + test + build green on ubuntu+windows CI | typecheck/lint/test verified locally; build and CI not run; no remote |
| P01 Windows smoke | NOT met (documented "not run"); needs W6 test + a CI run |

## Blocks for phases 02-04
- 02: none blocking. Decide W5 (int/float for Odoo + price) in `lib/py-compat`, and W3 (timestamp convention) as a shared rule.
- 03: resolve W2 (upsert by handle, collision policy, `collection_products.handle`) and W3 before writing `upsert_product_json` equivalent; Odoo import must keep type tags (W5).
- 04: W4 (stratified committed sample) before parity goes into `npm test`/CI; parity against `large/` stays local-only and must say so.
- Phase 10 gate: Windows smoke (W6).

## Actions In Order
1. W1: heartbeat on progress, recover-at-startup-only, singleton lock, external-fail abort, test.
2. W3 + W2: pick timestamp convention and SKU/handle collision policy; add `collection_products.handle`; write both into phase 03 file.
3. W4: stratify the committed sample (>= 2 products per check_item x status), regenerate, re-run `run-all.py --twice`.
4. W6: split `worker/main.ts`, add spawn-based smoke test to required suite; run CI on a real remote (windows).
5. W5: record the int/float decision for Odoo `data` and fingerprint formatting.
6. W7/W8: secret-scan allowlist or placeholders; split MANIFEST; record source DB identity.
7. S1-S13 as time allows (S6 backup-before-migrate and S7 CI gates first).

## Numbers
- Type coverage: strict + noUncheckedIndexedAccess, 0 `any`/ignore directives (not measured as a %)
- Test coverage: not measured (no coverage tool configured); 28 tests / 4 files, db + worker only
- Lint findings: 0 (`eslint .`), typecheck 0 errors
- Vulnerabilities (prod): 2 moderate (exceljs -> uuid)
- Fixtures: 244 hashed files, 8,257 products, 140,369 golden rows, 742 image fp, 249 pytest ids

## Still Unresolved
- Does the project want the singleton-worker lock (W1c) or is "single worker, documented" accepted? Needs Vi/owner call.
- Timestamp convention (local naive vs UTC) tied to plan open question #1 (timezone name).
- Are the public Constructor/Shopify tokens acceptable in a (future) remote repo?
- `drizzle-kit` glob support for schema list (S8) not verified.
- CI and `next build` not executed in this review; Windows untested.

## Tóm tắt (Vietnamese)
Nhìn chung chắc tay: claim job nguyên tử đúng, WAL/migration có retry, không lộ secret hay doanh thu, exporter Python gọi đúng hàm gốc, fixture xác định (chạy 2 lần cùng hash, 249 test id, 742/742 fingerprint ảnh). Không có lỗi critical.
Cần sửa trước khi làm tiếp: (1) worker khôi phục job "stale" ở mỗi lượt poll nên worker thứ hai có thể đánh fail job đang chạy thật (đã tái hiện: job 1 bị fail, job 2 chạy chồng, kết quả job 1 bị bỏ im lặng) → chỉ recover lúc khởi động, ghi heartbeat khi `progress()`, thêm khoá singleton; (2) `products.sku` PK + `handle` UNIQUE sẽ làm cả lượt refresh/scan nổ nếu Shopify có SKU trùng hoặc đổi SKU → upsert theo handle + chính sách đụng độ, thêm `collection_products.handle`; (3) hai kiểu timestamp (UTC `Z` vs giờ local của Python) lẫn nhau sẽ so sánh chuỗi sai → chốt một kiểu ngay; (4) mẫu fixture commit gần như toàn PASS (0 FAIL) nên CI không bắt được lỗi nhánh fail → lấy mẫu phân tầng; (5) Odoo `data` JSON mất phân biệt int/float (212 SKU `retail_price` là float) → fingerprint Done khi migrate sẽ lệch; (6) entry guard của worker có thể không chạy `main()` trên Windows và CI không bao giờ chạy entrypoint → tách `worker/main.ts` + smoke test spawn. Ngoài ra: token public (Constructor/Shopify storefront) trong HTML fixture sẽ bị secret scanner báo; MANIFEST liệt kê cả file `large/` đã gitignore. `.npmrc ignore-scripts=true` ổn (chỉ esbuild/fsevents có script, không ảnh hưởng), nên thêm allowlist trong CI. Windows smoke chưa chạy (đã ghi rõ).
Điểm 7.5/10 — approve with fixes. Không chặn phase 02; phase 03 cần chốt (2)(3)(5) trước; phase 04 cần (4).

**Status:** DONE_WITH_CONCERNS
**Summary:** Approve with fixes, 7.5/10; no critical, 8 warnings (stale recovery, SKU PK collisions, timestamp convention, all-PASS sample, int/float Odoo, Windows entrypoint, public tokens, MANIFEST), 13 suggestions.
**Concerns/Blockers:** W1-W6 should be settled before phase 03/04 build on this; Windows smoke and CI not yet executed.
