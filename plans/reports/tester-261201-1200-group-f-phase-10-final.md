# Group F (phase 10) final tempering: PDP Audit Next.js port

**Date:** 2026-12-01 | **Work context:** `/Users/dang.xuan.thang/Desktop/Lovepop_audit/pdp-audit-web` (main)
**Tested HEAD:** `28c3433` (final). Earlier passes on `e940c67` (first pass, full gate set) and `8854c2b` (full re-run after three fix commits). HEAD moved during this run by other commits; each pass is labelled below.
**Working tree:** the user's uncommitted theme toggle (`app/layout.tsx`, `components/shell/nav-sidebar.tsx`, `components/shell/theme-toggle.tsx`, `docs/pdp-check-mechanism.html`) was never modified or staged by me.

## Verdict

All required gates exit 0 on the final HEAD, on a clean `git archive` export. Three acceptance items are not met as literally written:

1. Filter interaction on a 758-product collection: typed search takes 319 to 382 ms against the 200 ms target. Checkbox and result-status select are inside the target (98 to 137 ms).
2. E2E "0 requests to any real host": 0 requests completed off-machine, but the browser attempts 438 requests per run to `cdn.shopify.com`, all aborted by the test route.
3. Nightly large-fixture guard, positive path: cannot be proven here. `PDP_ODOO_XLSX` (the Odoo export) is not on this machine. Only the two negative cases were run.

**Status:** DONE_WITH_CONCERNS

## Gate results (final HEAD 28c3433, clean export)

| Gate | Command | Exit | Result |
|---|---|---|---|
| Typecheck | `npm run typecheck` | 0 | clean |
| Lint | `npm run lint` | 0 | clean |
| Required tests, run 1/2/3 | `npm test` x3 | 0 / 0 / 0 | 169 files passed, 4 skipped; 3819 passed, 18 skipped, 0 failed in each run. No flakiness across runs |
| Ported tests | `npm run test:ported` | 0 | 3819 passed, 18 skipped, 0 failed |
| Port map | `npm run check:port-map` | 0 | 249/249 pytest ids have a Vitest test; 0 extra, 0 duplicated, 0 stale |
| Parity (full set) | `PARITY_PYTHON_DB=<copy> npm run test:parity` | 0 | 6 files, 1651/1651 passed, 0 skipped (with `large/` present) |
| Build | `npm run build` | 0 | compiled, no warnings, no deprecation notices |
| E2E, run 1 / 2 | `E2E_PYTHON_DB=<copy> npx playwright test` x2 | 0 / 0 | 13/13 passed each run; 51.6 s and 52.0 s |
| Dependencies | `npm ls --all` | 0 | resolves |
| Workflows | `actionlint` on `ci.yml`, `nightly.yml` | 0 | clean |

The 18 skipped tests in `npm test` are env-gated golden suites (`listing-golden-parity`, `excel-shape`, `odoo-golden-parity`). They need `PARITY_PYTHON_DB` or `PDP_ODOO_XLSX`, which the plain `npm test` run does not set. Not a regression: skip count matches the env (23 skipped on `e940c67` with no `large/` folder; 18 on HEAD with `large/` present and no env).

**Coverage:** not measured. It is not in this group's Scope Contract and no coverage run was executed.

**Timing:** `npm test` 25 to 68 s depending on machine load; typecheck 6 s; lint 6 to 20 s; build 13 s; full parity 26 to 28 s; E2E about 52 s.

**Slowest E2E tests:** `jobs-offline-429` storefront-429 rescan 16.7 s; `image-check` prepare with CDN stub 10.4 s; `odoo-upload` 5.4 s. None timed out. The 16.7 s test is the first to tighten if it is a fixed wait.

## Carried-over checks (run on `8854c2b`)

Between `8854c2b` and `28c3433`, `git diff --name-only 8854c2b HEAD -- lib scripts worker app components` lists 0 files. The commits in between touch only `.github/workflows/nightly.yml`, `docs/dev-setup.md`, `tests/e2e/support/*`, and two test files. So the migration, compare, launcher and UI results below still describe the final HEAD.

- **Migration:** run 1 exit 0. Run 2 (idempotent) exit 0 with 0 inserts and 0 updates; every table `same` (271 reviews, 8257 products, 26877 check results). Backup taken before run 2.
- **Compare with Python:** `npm run compare:python -- --python <copy> --app <migrated copy>` exit 0, **0 differences**. Totals FAIL 156 / MANUAL 696 / NO_REFERENCE 112, identical on both sides.
- **Launcher smoke** (`scripts/start.ts`, cwd outside the project, `PDP_DATA_DIR` with spaces, `PDP_PORT=3131`, `PDP_NO_BROWSER=1`):
  - health ok after 1.15 s
  - noop job claimed and done
  - SIGINT: launcher exit 0 in 0.09 s, port closed, no children left, `meta.worker_lock` empty
  - log shows the worker stopped by IPC from the launcher, then "stopped"
- **Worker lock:** a standalone worker holds the lock. `npm run worker:unlock` exits 1 with "A worker looks alive: pid ..., last heartbeat 4 s ago". After the worker's SIGINT (exit 0 in 0.08 s) the lock is empty and `worker:unlock` exits 0 with "No worker lock is set".
- **db:migrate** run 1 and run 2: both exit 0.
- **export:reviews** exit 0. `reviews.csv` 271 rows x 10 columns; `signoffs.csv` 0 rows; `image-feedback.csv` 0 rows. All three parse with the Python csv module (UTF-8 with BOM, uniform column count).
- **Batch files:** the committed blob is LF (`git ls-files --eol`: `i/lf`), and `.gitattributes` sets `*.bat text eol=crlf`. A real checkout (`git checkout-index`) gives CRLF on every line (35 and 41 CR bytes). The brief's wording "CRLF in the committed blob" is not literal, but the checkout result is what Vi gets. `windows-batch-files.test.ts` pins the attribute, CRLF, `cd /d "%~dp0"`, the `v24` check, and the npm scripts called.
- **Workflows:** every `uses:` in `ci.yml` and `nightly.yml` is pinned to a 40-hex SHA. Every job and step carrying `timeout-minutes` (11 per file).
- **Cutover:** rollback section present in `docs/cutover-checklist.md`. "Vi's written confirmation" section is empty, as required.

## Browser measurements

**Lighthouse** (v13.6.0, accessibility category only, production build on migrated copy, Chrome for Testing from the Playwright cache):

| Page | Score |
|---|---|
| Dashboard `/` | 100 (1.00) |
| Collection `/collections/christmas-cards-for-friends` | 100 (1.00) |

Both pass the >= 95 bar. The UI code has not changed since `e940c67`.

**Filter interaction** (Playwright MCP Chromium, production build, collection `christmas-cards-for-friends`, 758 products). No collection in the DB has 480 to 520 products, so this is the nearest collection above 500. The largest is `holiday-cards` at 1240. Times are from input event to result-count change, measured in-page with `performance.now()` and `requestAnimationFrame`:

| Control | Samples (ms) | Target 200 ms |
|---|---|---|
| Search box (typed; 250 ms debounce by design) | 382, 346, 357, 319, 353, 341, 362 | **miss** |
| "Chỉ sản phẩm có vấn đề" checkbox | 120, 108, 106 | pass |
| "Kết quả" select | 98, 109, 137 | pass |

The "Nhóm check" select was not timed: its change does not move the 758 count, so there is nothing to measure.

**E2E network stub**, per run (identical in both runs and on HEAD): `stubRequests` 10 (constructor 2, cdn 6, storefront 2), `unknownPaths` 0, `serverEgressRefused` 0 (no `egress-blocked.log`), `browserAborted` `cdn.shopify.com` 438 (all `tolerated: true`, none failed a test). So no completed request left the machine, but the browser does attempt 438 of them per run. The aborts come from product `<img>` tags pointing at the Shopify CDN, which the route in `tests/e2e/support/e2e-test.ts:17` tolerates.

## Failures (with real error text)

**F1. Working-tree `npm test`: exit 1, 12 failed (expected).** Files: `tests/unit/ui/app-shell.test.ts` (11 of 11), `tests/unit/ui/table-filter-header-extensions.test.ts` (1). Re-run at the end of the work: same 12 failures, 3810 passed, 15 skipped.

```
TypeError: window.matchMedia is not a function
  ❯ currentTheme components/shell/theme-toggle.tsx:16:17
  ❯ mountSyncExternalStore node_modules/react-dom/...
```

- Root cause: `components/shell/theme-toggle.tsx:16` and `:22` call `window.matchMedia(...)` on the render path. jsdom has no `matchMedia`.
- Recommended fix (not applied; the file belongs to the user's uncommitted work): guard the call (`typeof window.matchMedia === 'function'` falling back to `'light'`) or add a `matchMedia` stub to the Vitest setup.

**F2. Nightly large-fixture guard, negative cases: exit 1 in both (expected).** The guard must fail when inputs are missing.
- Without `large/`: lists all 9 `tests/fixtures/golden/large/*` paths, plus `env PDP_ODOO_XLSX is not set`.
- With `large/` but no `PDP_ODOO_XLSX`: `AssertionError: expected [ 'env PDP_ODOO_XLSX is not set' ] to deeply equal []`.

No failure in any product gate.

## Not verified here

- Positive nightly path: needs an Odoo export xlsx supplied by the nightly secret. None is on this machine.
- Windows (no machine) and GitHub-hosted CI (no remote run): deliberately skipped per scope.
- Coverage numbers: not in scope, not measured.

## Durable tests

None added. Every contract in this group's scope already has an owning test: `windows-batch-files`, `start-supervisor`, `start-worker-graceful-stop`, `worker-unlock`, `compare-with-python`, `export-reviews`, `migrate-failure-and-race`, `nightly-golden-inputs-required`, `e2e-global-setup-cleanup`. The gaps found are a performance target miss and a wording mismatch, not untested code paths. No commit was made.

## Process note

The first launcher smoke hung. The cause was my harness: `$!` pointed at a subshell, so SIGINT never reached the worker. The app was fine. The fixed smoke is the one reported, and it was re-run on each HEAD.

## Concerns, open questions, next work

**Blocking:** none for the daily cutover path. Every product gate is green.

**Needs a decision:**
1. "0 requests" wording. Either accept "0 requests leave the machine" (current behaviour, verified by stub and egress logs), or stop the browser from attempting CDN images in E2E. The second needs a host override for the image URLs, which is an app change.
2. Search debounce vs the 200 ms target. Either accept that typed search is about 250 ms by design, or lower `searchDebounceMs` in `components/data-table/filter-bar.tsx:20` (currently 250) and re-measure.
3. Nightly positive path. Confirm the Odoo export is in the `GOLDEN_LARGE_URL` / secret set so the first real nightly proves the guard green.
4. HEAD moved three times during this run (`8854c2b`, then `28c3433`). Whoever commits should keep the test-touching commits separate from the start/migrate fixes so the next verification has a stable target.

**Ranked improvements, heaviest first:**
1. Search debounce to meet the 200 ms target (`filter-bar.tsx:20`); re-measure on the 758-product collection.
2. Decide and document the E2E "0 requests" definition; the current 438 attempts per run should not look like a leak in future reviews.
3. Confirm the nightly positive path with `PDP_ODOO_XLSX` supplied.
4. Theme toggle `matchMedia` guard (F1) before the theme change is committed, or the suite stays red.
5. Tighten the 16.7 s offline-429 E2E wait if it is a fixed sleep.

## Commands run (JSON)

Every gate run is listed below with its real exit code. Runs with a non-zero code are expected-fail checks or the known working-tree failures, marked in their summaries.

```json
{
 "commands": [
  {
   "command": "npm run typecheck",
   "exitCode": 0,
   "status": "pass",
   "summary": "[typecheck] > tsc --noEmit",
   "ts": "2026-12-01T02:22:09Z"
  },
  {
   "command": "npm run lint",
   "exitCode": 0,
   "status": "pass",
   "summary": "[lint] > eslint .",
   "ts": "2026-12-01T02:22:15Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-run1] Test Files 164 passed | 5 skipped (169); Tests 3802 passed | 23 skipped (3825)",
   "ts": "2026-12-01T02:22:21Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-run2] Test Files 164 passed | 5 skipped (169); Tests 3802 passed | 23 skipped (3825)",
   "ts": "2026-12-01T02:22:52Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-run3] Test Files 164 passed | 5 skipped (169); Tests 3802 passed | 23 skipped (3825)",
   "ts": "2026-12-01T02:23:24Z"
  },
  {
   "command": "npm run test:ported",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-ported] Test Files 164 passed | 5 skipped (169); Tests 3802 passed | 23 skipped (3825)",
   "ts": "2026-12-01T02:23:49Z"
  },
  {
   "command": "npm run check:port-map",
   "exitCode": 0,
   "status": "pass",
   "summary": "[check-port-map] port-map: 249/249 pytest node ids have a Vitest test, 0 extra, 0 duplicated, 0 stale in tests/port-map.json",
   "ts": "2026-12-01T02:24:15Z"
  },
  {
   "command": "PARITY_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' npm run test:parity",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-parity] Test Files 5 passed | 1 skipped (6); Tests 1647 passed | 4 skipped (1651)",
   "ts": "2026-12-01T02:24:29Z"
  },
  {
   "command": "npm run build",
   "exitCode": 0,
   "status": "pass",
   "summary": "[build] ƒ  (Dynamic)  server-rendered on demand",
   "ts": "2026-12-01T02:24:30Z"
  },
  {
   "command": "PARITY_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' npm run test:parity",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-parity-full-large] Test Files 6 passed (6); Tests 1651 passed (1651)",
   "ts": "2026-12-01T02:24:57Z"
  },
  {
   "command": "PDP_DATA_DIR='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-data' npx tsx scripts/migrate-from-python.ts --from '/private/tmp/claude-759427266/-Users-dang-xuan-t",
   "exitCode": 0,
   "status": "pass",
   "summary": "[migrate-run1] Review sample: 20/20 reviews show on the right product",
   "ts": "2026-12-01T02:25:23Z"
  },
  {
   "command": "PDP_DATA_DIR='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-data' npx tsx scripts/migrate-from-python.ts --from '/private/tmp/claude-759427266/-Users-dang-xuan-t",
   "exitCode": 0,
   "status": "pass",
   "summary": "[migrate-run2-idempotent] Review sample: 20/20 reviews show on the right product",
   "ts": "2026-12-01T02:25:25Z"
  },
  {
   "command": "npm run compare:python -- --python '/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' --app '/private/tmp/claude-759427266/-Users-dang-xuan",
   "exitCode": 0,
   "status": "pass",
   "summary": "[compare-python] 0 differences; FAIL 156 / MANUAL 696 / NO_REFERENCE 112 on both sides",
   "ts": "2026-12-01T02:25:28Z"
  },
  {
   "command": "E2E_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' E2E_SKIP_BUILD=1 E2E_KEEP_RUN_DIR=1 npx playwright test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[e2e-run1] 13 passed (51.2s)",
   "ts": "2026-12-01T02:25:47Z"
  },
  {
   "command": "E2E_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' E2E_SKIP_BUILD=1 E2E_KEEP_RUN_DIR=1 npx playwright test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[e2e-run2] 13 passed (52.7s)",
   "ts": "2026-12-01T02:26:39Z"
  },
  {
   "command": "npm test",
   "exitCode": 1,
   "status": "fail",
   "summary": "[test-working-tree] EXPECTED: 12 failed in 2 files, TypeError: window.matchMedia is not a function (components/shell/theme-toggle.tsx:16). Test Files 2 failed | 166 passed | 3 skipped (171); Tests 12 failed | 3806 passed | 15 skipped (3833)",
   "ts": "2026-12-01T02:38:19Z"
  },
  {
   "command": "PDP_REQUIRE_LARGE=1 PARITY_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' '/private/tmp/claude-759427266/-Users-dang-xuan-tha",
   "exitCode": 1,
   "status": "fail",
   "summary": "[nightly-guard-no-large] EXPECTED FAIL (negative check): Test Files 1 failed (1); Tests 1 failed | 1 passed (2)",
   "ts": "2026-12-01T02:39:10Z"
  },
  {
   "command": "env -u PDP_ODOO_XLSX PDP_REQUIRE_LARGE=1 PARITY_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' '/private/tmp/claude-759427266",
   "exitCode": 1,
   "status": "fail",
   "summary": "[nightly-guard-large-no-xlsx] EXPECTED FAIL (negative check): Test Files 1 failed (1); Tests 1 failed | 1 passed (2)",
   "ts": "2026-12-01T02:39:10Z"
  },
  {
   "command": "PARITY_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-with-large] Test Files 168 passed | 1 skipped (169); Tests 3821 passed | 4 skipped (3825)",
   "ts": "2026-12-01T02:39:23Z"
  },
  {
   "command": "npm ls --all > /dev/null",
   "exitCode": 0,
   "status": "pass",
   "summary": "[npm-ls-all] ",
   "ts": "2026-12-01T02:40:32Z"
  },
  {
   "command": "npm run typecheck",
   "exitCode": 0,
   "status": "pass",
   "summary": "[typecheck-h2] > tsc --noEmit",
   "ts": "2026-12-01T02:41:18Z"
  },
  {
   "command": "npm run lint",
   "exitCode": 0,
   "status": "pass",
   "summary": "[lint-h2] > eslint .",
   "ts": "2026-12-01T02:41:24Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-h2-run1] Test Files 167 passed | 4 skipped (171); Tests 3815 passed | 18 skipped (3833)",
   "ts": "2026-12-01T02:41:44Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-h2-run2] Test Files 167 passed | 4 skipped (171); Tests 3815 passed | 18 skipped (3833)",
   "ts": "2026-12-01T02:42:52Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-h2-run3] Test Files 167 passed | 4 skipped (171); Tests 3815 passed | 18 skipped (3833)",
   "ts": "2026-12-01T02:43:35Z"
  },
  {
   "command": "npm run test:ported",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-ported-h2] Test Files 167 passed | 4 skipped (171); Tests 3815 passed | 18 skipped (3833)",
   "ts": "2026-12-01T02:44:13Z"
  },
  {
   "command": "npm run check:port-map",
   "exitCode": 0,
   "status": "pass",
   "summary": "[check-port-map-h2] port-map: 249/249 pytest node ids have a Vitest test, 0 extra, 0 duplicated, 0 stale in tests/port-map.json",
   "ts": "2026-12-01T02:44:51Z"
  },
  {
   "command": "PARITY_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' npm run test:parity",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-parity-h2] Test Files 6 passed (6); Tests 1651 passed (1651)",
   "ts": "2026-12-01T02:44:55Z"
  },
  {
   "command": "npm run build",
   "exitCode": 0,
   "status": "pass",
   "summary": "[build-h2] ƒ  (Dynamic)  server-rendered on demand",
   "ts": "2026-12-01T02:45:24Z"
  },
  {
   "command": "PDP_DATA_DIR='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f2-data' npx tsx scripts/migrate-from-python.ts --from '/private/tmp/claude-759427266/-Users-dang-xuan-",
   "exitCode": 0,
   "status": "pass",
   "summary": "[migrate-h2-run1] Review sample: 20/20 reviews show on the right product",
   "ts": "2026-12-01T02:45:37Z"
  },
  {
   "command": "PDP_DATA_DIR='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f2-data' npx tsx scripts/migrate-from-python.ts --from '/private/tmp/claude-759427266/-Users-dang-xuan-",
   "exitCode": 0,
   "status": "pass",
   "summary": "[migrate-h2-run2-idempotent] Review sample: 20/20 reviews show on the right product",
   "ts": "2026-12-01T02:45:40Z"
  },
  {
   "command": "npm run compare:python -- --python '/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' --app '/private/tmp/claude-759427266/-Users-dang-xuan",
   "exitCode": 0,
   "status": "pass",
   "summary": "[compare-python-h2] 0 differences; FAIL 156 / MANUAL 696 / NO_REFERENCE 112 on both sides",
   "ts": "2026-12-01T02:45:43Z"
  },
  {
   "command": "E2E_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' E2E_SKIP_BUILD=1 E2E_KEEP_RUN_DIR=1 npx playwright test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[e2e-h2-run1] 13 passed (51.4s)",
   "ts": "2026-12-01T02:45:43Z"
  },
  {
   "command": "E2E_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' E2E_SKIP_BUILD=1 E2E_KEEP_RUN_DIR=1 npx playwright test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[e2e-h2-run2] 13 passed (51.3s)",
   "ts": "2026-12-01T02:46:36Z"
  },
  {
   "command": "npm ls --all > /dev/null",
   "exitCode": 0,
   "status": "pass",
   "summary": "[npm-ls-all-h2] ",
   "ts": "2026-12-01T02:47:28Z"
  },
  {
   "command": "npm test -- --reporter=verbose",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-h2-verbose-skips] Test Files 167 passed | 4 skipped (171); Tests 3815 passed | 18 skipped (3833)",
   "ts": "2026-12-01T02:47:59Z"
  },
  {
   "command": "npm test",
   "exitCode": 1,
   "status": "fail",
   "summary": "[test-working-tree-recheck] EXPECTED: 12 failed in 2 files, TypeError: window.matchMedia is not a function (components/shell/theme-toggle.tsx:16). Test Files 2 failed | 168 passed | 3 skipped (173); Tests 12 failed | 3810 passed | 15 skipped (3837)",
   "ts": "2026-12-01T02:48:43Z"
  },
  {
   "command": "npm run typecheck",
   "exitCode": 0,
   "status": "pass",
   "summary": "[typecheck-h3] > tsc --noEmit",
   "ts": "2026-12-01T02:49:39Z"
  },
  {
   "command": "npm run lint",
   "exitCode": 0,
   "status": "pass",
   "summary": "[lint-h3] > eslint .",
   "ts": "2026-12-01T02:49:45Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-h3-run1] Test Files 169 passed | 4 skipped (173); Tests 3819 passed | 18 skipped (3837)",
   "ts": "2026-12-01T02:49:51Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-h3-run2] Test Files 169 passed | 4 skipped (173); Tests 3819 passed | 18 skipped (3837)",
   "ts": "2026-12-01T02:50:27Z"
  },
  {
   "command": "npm test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-h3-run3] Test Files 169 passed | 4 skipped (173); Tests 3819 passed | 18 skipped (3837)",
   "ts": "2026-12-01T02:51:03Z"
  },
  {
   "command": "npm run test:ported",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-ported-h3] Test Files 169 passed | 4 skipped (173); Tests 3819 passed | 18 skipped (3837)",
   "ts": "2026-12-01T02:51:35Z"
  },
  {
   "command": "npm run check:port-map",
   "exitCode": 0,
   "status": "pass",
   "summary": "[check-port-map-h3] port-map: 249/249 pytest node ids have a Vitest test, 0 extra, 0 duplicated, 0 stale in tests/port-map.json",
   "ts": "2026-12-01T02:52:08Z"
  },
  {
   "command": "PARITY_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' npm run test:parity",
   "exitCode": 0,
   "status": "pass",
   "summary": "[test-parity-h3] Test Files 6 passed (6); Tests 1651 passed (1651)",
   "ts": "2026-12-01T02:52:11Z"
  },
  {
   "command": "npm run build",
   "exitCode": 0,
   "status": "pass",
   "summary": "[build-h3] ƒ  (Dynamic)  server-rendered on demand",
   "ts": "2026-12-01T02:52:37Z"
  },
  {
   "command": "E2E_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' E2E_SKIP_BUILD=1 E2E_KEEP_RUN_DIR=1 npx playwright test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[e2e-h3-run1] 13 passed (51.6s)",
   "ts": "2026-12-01T02:52:50Z"
  },
  {
   "command": "E2E_PYTHON_DB='/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/f-py/python-golden-copy.db' E2E_SKIP_BUILD=1 E2E_KEEP_RUN_DIR=1 npx playwright test",
   "exitCode": 0,
   "status": "pass",
   "summary": "[e2e-h3-run2] 13 passed (52.0s)",
   "ts": "2026-12-01T02:53:42Z"
  },
  {
   "command": "npm ls --all > /dev/null",
   "exitCode": 0,
   "status": "pass",
   "summary": "[npm-ls-all-h3] ",
   "ts": "2026-12-01T02:54:35Z"
  },
  {
   "command": "npx -y lighthouse@13.6.0 http://127.0.0.1:3132/ --only-categories=accessibility --chrome-flags=--headless=new --output=json",
   "exitCode": 0,
   "status": "pass",
   "summary": "accessibility score 1.00 (100) on Dashboard /",
   "ts": "2026-12-01T02:36:29Z"
  },
  {
   "command": "npx -y lighthouse@13.6.0 http://127.0.0.1:3132/collections/christmas-cards-for-friends --only-categories=accessibility --chrome-flags=--headless=new --output=json",
   "exitCode": 0,
   "status": "pass",
   "summary": "accessibility score 1.00 (100) on collection detail (758 products)",
   "ts": "2026-12-01T02:36:40Z"
  },
  {
   "command": "bash launcher-smoke.sh (scratch; tsx scripts/start.ts from f-final: health, job claim, SIGINT, worker:unlock refuse/clear, db:migrate x2, export:reviews)",
   "exitCode": 0,
   "status": "pass",
   "summary": "on e940c67: health 1.33 s; job done; SIGINT exit 0 in 0.09 s; lock empty; unlock live exit 1; unlock after stop exit 0; migrate 0/0; export 0",
   "ts": "2026-12-01T02:35:27Z"
  },
  {
   "command": "bash launcher-smoke-h2.sh (same steps, tsx scripts/start.ts from f2-final on 8854c2b)",
   "exitCode": 0,
   "status": "pass",
   "summary": "on 8854c2b: health 1.15 s; job done; SIGINT exit 0 in 0.09 s; lock empty; unlock live exit 1; unlock after stop exit 0; migrate 0/0; export 0",
   "ts": "2026-12-01T02:47:52Z"
  }
 ]
}
```

**Status:** DONE_WITH_CONCERNS
