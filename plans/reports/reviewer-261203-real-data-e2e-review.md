# Review: real-data Playwright E2E suite (fe3936b, ba8b38c)

## Review Summary

### Scope
- Files: playwright.real.config.ts, tests/e2e-real/** (specs 01-06, support/* = 18 files), next.config.ts, package.json, .gitignore, eslint.config.mjs, tsconfig.json, docs/dev-setup.md ("E2E on real data"). Plan: plans/261203-1000-real-data-playwright-e2e/plan.md.
- Lines: ~1,000 new in tests/e2e-real (largest file 107 lines: under the 200-line rule). docs/dev-setup.md is 444 lines (pre-existing overrun, +30).
- Depth: specific. `git diff 3031542..HEAD` also contains an unrelated commit 81024d8 (guide/messages); ignored.
- Read for context (unchanged): tests/e2e/support/{app-under-test-processes,run-info,test-database,read-models,job-panel,rules-*}.ts, lib/fetch/{polite-client,fetch-config,http-errors,rate-limit-log}.ts, lib/db/{client,migrate,paths,time}.ts, lib/migrate/backup.ts, lib/scan/scan-collection.ts, worker/jobs/scan.ts, app/api/jobs/route.ts.
- NOT run: the suite itself (it talks to the real lovepop.com; read-only review). Run: `tsc --noEmit` (exit 0), `eslint tests/e2e-real playwright.real.config.ts next.config.ts` (exit 0).

### Assessment
Well built. The live DB is only ever opened `readonly` (live-data-safety-guard.ts:57, real-database-snapshot.ts:27, backupDatabase into the run dir), the migrate step runs on the copy and its pre-migrate backup goes next to the copy (lib/db/migrate.ts:80), the app/worker env pins every data path and host (real-app-environment.ts:22-32), the port is an OS-chosen free port (never 3000), the build goes to its own distDir, and `next.config.ts` defaults to `.next` exactly as before. I found NO path that writes the live DB, the live data folder, `.next` or port 3000 in the normal flow.

The weak points are the fail-open edges of the 429 breaker (size probe, mid-scan 403), a narrow CF-header echo path, a spec process with no `PDP_DATA_DIR` pin, a guard that is never proven active, and silent `test.skip` that can turn the headline rules flow into a vacuous green. No Critical finding. 12 Warnings, 10 Suggestions.

### Critical
None.

### Warning (High -> Medium)

W1. Breaker fails open in the size probe. `tests/e2e-real/support/live-collection-size.ts:23` returns `null` for any `!res.ok` (429, 403, challenge) and `real-target-collections.ts:75` keeps probing the next candidate (up to 12 requests, 600 ms apart) and then selects targets from stored sizes, so the scan starts into a known block. Nothing calls `markBlocked`. The header comment claims "first sign of a block returns null and the caller carries on", which contradicts "every request during a block extends it" (polite-client.ts:4). Also the pace is 600 ms (live-collection-size.ts:18) but the app limits `.json` lists to 1.5 s (`JSON_LIST_INTERVAL`, polite-client.ts:24) because "bulk pages are limited first"; the docs say "at the app's own pace". Fix: make the probe return `{ size } | { blocked: reason, status }`; on blocked call `markBlocked(runDir, ...)`, stop probing, and in strict throw. Use `JSON_LIST_INTERVAL * 1000` for the gap. Same gap in `storefront-preflight.ts:24-28`: a 3xx answer returns `ok: true` without looking at `Location` (a redirect to a challenge/login page passes); treat 3xx as ok only when `Location` is on the same host and not a challenge.

W2. CF secret can leak through the preflight error text. `storefront-preflight.ts:21` embeds `e.message` in `reason`. Verified on Node 24: a header value containing CR/LF/NUL makes undici throw `Headers.append: "<the value>" is an invalid header value.` (message holds the value verbatim; other bad characters give just "fetch failed"). `reason` then goes to the console (`real-global-setup.ts:45`), `<run>/storefront-blocked.json` (`rate-limit-breaker.ts:24`), and the skip reasons shown in the list/HTML report (`real-e2e-test.ts:32`, `blockedReason`). Fix: validate first with the app's own `validateSecretHeader`/`secretHeaderFromEnv({ ...readLocalEnv(), ...process.env })` (lib/fetch/fetch-config.ts:56-80; its errors name the setting, never the value; this also removes the duplicate parsing in real-app-environment.ts:10-16), and report `e.cause?.code ?? e.name` instead of `e.message`.

W3. CF header can be sent to a non-https / non-lovepop URL. `storefront-preflight.ts:14` accepts `E2E_REAL_PREFLIGHT_URL` of any host and `:16` attaches the secret to it. docs/dev-setup.md says the value is "sent over https only" and the variable is "a loopback server": neither is enforced. Fix: parse the override and refuse unless hostname is loopback; do NOT attach the CF header when the override is used (a 429 test double does not need it).

W4. The spec/runner process has no data-dir pin. `real-global-setup.ts:50-53` exports only the RUN_ENV vars; `PDP_DATA_DIR` stays unset (or whatever the shell holds) in Playwright's own process and workers. Any current or future call that reaches `getDbHandle()` there (e.g. via a lib import in a spec) opens `<cwd>/data/pdp-audit.db`, which in the main checkout IS the live database (opened writable, migrated, WAL-written). Today the shared helpers are careful (read-models.ts:11-16), but the safety rests on convention. Fix: in the setup `Object.assign`, also set `PDP_DATA_DIR: paths.dataDir` and `PDP_AI_QUEUE_DIR: paths.queueDir`. Observation (unattributed, could not prove origin): the worktree has an empty, fully migrated `data/pdp-audit.db` (+wal touched 11:51, today) although docs say a worktree "has no data/ of its own". If any step of the suite created it, that is exactly this hole; worth one check by the author.

W5. Egress guard is never proven active, so the run can pass vacuously. `real-e2e-test.ts:47-50` asserts the egress log is empty; if `--import=<guard>` silently failed to apply (path with odd characters, NODE_OPTIONS replaced by a wrapper), the log stays empty and every test passes with no protection. Fix: a canary in the setup: `spawnSync(process.execPath, ['-e', "require('node:net').connect(80,'e2e-canary.invalid')..."], { env })` with the same env, expect the refusal line in `egressLog` (then truncate the log). Also by design (shared `buildApp`, app-under-test-processes.ts:56-58) the build runs UNGUARDED with the CF header in env; fine for `next build`, but it is not "every process" as docs.md reads. Loopback is allowed on any port (egress-allowlist-guard.mjs:11,30), so port 3000 is reachable if ever configured; low risk, noted.

W6. MAX_SCAN_PDPS cap: cancel is unchecked and incomplete. `real-scan-job.ts:35`: `request.post('/cancel')` response ignored; the test then throws without waiting for the worker to stop (the handler stops "at its next progress report", cancel-job.ts:3-5), and later specs 03-06 start while a big scan may still run if the cancel was refused (409/500). The cap only works once `progress_total` is non-null, i.e. after the first PDP (scan-collection.ts: `onItem` is the only setter), so the grid read of an unexpectedly huge collection is not capped. With `E2E_REAL_COLLECTIONS` (`real-target-collections.ts:49`) the probe size is not checked against the cap at all, even though the probe knows it (250 = "250 or more"). Fix: `expect(cancelRes.ok())`, then poll until `failed`; reject in `fromEnv` when probe > MAX_SCAN_PDPS (export the constant next to MAX products) before any scan.

W7. Mid-scan 403/Cloudflare block is neither stopped nor detected. Only HTTP 429 raises `RateLimited` (polite-client.ts:154-160). A 403 is a non-retry `FetchError` -> each remaining PDP becomes an `html_error` (scan-collection.ts:80-84) and the job ends `done`. `real-scan-job.ts:59-67` only trips the breaker on the 429 message, and the spec-02 invariants (`scan-result-invariants.ts:31-41`) are structural, so a scan that got 403 on every page passes. The app keeps requesting up to 80 pages. Fix: after `done`, read `job.result.summary.htmlErrors.length` (scan-summary.ts:18); if it is >= half of the products (or any error text starts `HTTP 403`), `markBlocked` + skip / fail in strict.

W8. Sensitive files land in the project tree (OneDrive-synced). `04-export-matches-page.spec.ts:36-37` saves each Excel export and `06-...spec.ts:22-23` copies the user's full Odoo export (internal prices) into `test-results-real/` under `...\OneDrive\Desktop\...`; traces (`retain-on-failure`) hold DOM/API JSON with the same data. They are git-ignored but the cloud sync copies them, and they persist until the NEXT run (Playwright cleans outputDir at start). Docs only say "delete them when you are done". Fix: write download/upload copies under `<run dir>/artifacts` (deleted at teardown), or `fs.rmSync` them in a `finally`; consider `trace: 'off'` unless an env flag is set, or document the data content of traces.

W9. Recent-429 guard has three soft spots. (a) `live-data-safety-guard.ts:91` skips it entirely in strict mode, so a strict run always sends the preflight GET during a known block, against "every request during a block extends it". Strict should fail, not probe: throw `RealRunRefused` in both modes. (b) `:78` parses the log stamp as machine-local time, but the app writes `nowIso()` which honours `PDP_TIMEZONE` (lib/db/time.ts:30-41); with a zone different from the OS, a recent 429 is read hours off and can be missed. (c) The same mismatch hits `02-...spec.ts:26` (`startedAt = nowIso()` in the runner, which does NOT load `.env.local`) vs the worker's stamps (`last_scanned_at >= startedAt`, scan-result-invariants checked_at). Fix: take "now" from `GET /api/jobs` `server_now` (route.ts doc: server clock in started_at format) and read `PDP_TIMEZONE` from `readLocalEnv()` for the log parse.

W10. `test.skip` hides a broken run; headline flow likely to skip. `03:28`, `04:25`, `05:28`, `06:18` skip on data conditions even with `E2E_REAL_STRICT=1`, and strict only controls the network. `pick-rule-target-product.ts:39-48` restricts spec 05's product to members of the 1-2 tiny target collections (3-12 listed products), so "PASS price + non-license + no title variant + plain fixed rule" is easily absent, then the most important rules flow reports green/skipped with nothing checked. Fix: in strict, convert these skips to failures; for 05, fall back to any scanned product of the copy (the `check` job is stored-data only; pass its real collection) and fail with the counts of candidates when none exists.

W11. Build side-effect on the user's tree. `next build` with `PDP_NEXT_DIST_DIR=.next-e2e-real` rewrote `next-env.d.ts` (verified in the worktree: it now imports `./.next-e2e-real/types/routes.d.ts`) and, once, `tsconfig.json` (the committed include/exclude changes are exactly that). The run dir is deleted but `.next-e2e-real` stays, so the user's next `tsc`/editor reads types from it until their next `next dev/build` flips it back; deleting the folder breaks typecheck. Fix: in `real-global-setup.ts` read `next-env.d.ts` before `buildApp` and restore it in a `finally` (and in the teardown); mention in docs.

W12. Docs do not match the code in 5 places (docs/dev-setup.md, "E2E on real data"):
- Strict + preflight block: docs say it "fails the `@network` specs"; code throws in the setup (`real-global-setup.ts:39`) so NO spec runs (including offline 01, 03-06).
- "sent over https only" (see W3).
- "The Cloudflare header value is read from `.env.local`": `real-app-environment.ts:12` reads the shell first, then `.env.local`.
- `E2E_REAL_SOURCE_DB`: "only `PDP_DATA_DIR` of `.env.local`": the app itself prefers the shell value (loadLocalEnv does not override); `live-data-safety-guard.ts:31` ignores a shell `PDP_DATA_DIR`, so a user who starts the live app with a shell variable gets a different (wrong) database copied, and the guard's overlap test (`:52`) only checks the shell value against the run dir.
- Worktree note: the guard's default is `<checkout>/data/pdp-audit.db`; when that exists but is empty the failure is "no rules" (`real-database-snapshot.ts:47`), not "does not exist".
Verified OK: variable names and defaults (E2E_REAL_SOURCE_DB/COLLECTIONS/MAX_PRODUCTS=12, min 3/STRICT/ALLOWED_HOSTS/PREFLIGHT_URL, E2E_REAL_ODOO_XLSX, E2E_SKIP_BUILD, E2E_KEEP_RUN_DIR, PDP_NEXT_DIST_DIR), 15 min (`RECENT_429_MS`), 80 (`MAX_SCAN_PDPS`), "a dozen" (`CANDIDATES = 12`), "retries once then gives up" (`RATE_LIMIT_RETRIES = 1`, wait 15 s), HEAVY job list, log file names, port/guard statements for the app and worker.

W13. Teardown robustness. `real-global-setup.ts:55-58`: if `app.stop()` rejects, `removeRunDir` is skipped; `:22` `fs.rmSync` can still throw EBUSY after 10 retries on Windows (SIGTERM = hard kill, sqlite handles linger), which masks the original error in the `catch` (`:59-61`) and leaves the private copy of the Odoo data in %TEMP% with no message. Fix: `try { await app.stop() } finally { removeRunDir(...) }` and wrap `rmSync` in try/catch that prints the folder to delete by hand.

### Suggestion
- S1. Three copies of the allow-list: `egress-allowlist-guard.mjs:13`, `real-e2e-test.ts:15-18` (browser variant, differs on purpose), and the unused export `DEFAULT_ALLOWED_HOSTS` (`real-run-paths.ts:27`, never imported). Delete the export or feed the `.mjs` from env at spawn.
- S2. `HEAVY_JOB_TYPES` (`live-data-safety-guard.ts:11`) omits `check-access` (it asks the site, worker/jobs/check-access.ts) and checks only `running`, so a `queued` scan the live worker picks up a second later is missed. Include `queued` for the same types.
- S3. `rate-limit-breaker.ts:36` hard-codes `\\logs\\`; use `path.join`.
- S4. `03-review-and-done.spec.ts`: no `finally` restores Done/reopen if the test fails after the Done click; spec 04 then compares an export against a collection with a hidden product and fails for a reason unrelated to export. Wrap in try/finally (reopen via API) or have 04 read the model with `show_done=1`.
- S5. `real-odoo-export-file.ts:46` counts rows with a non-empty SKU, but `06:44-45` equates it with `odoo_products` rows; if the export holds duplicate SKUs (real exports can) the loader's count differs and the spec fails on valid data. Count distinct SKUs or confirm the loader's rule.
- S6. `02:44-48` attaches `storefront_requests` but never asserts a budget. Add `expect(requests).toBeLessThanOrEqual(2 * MAX_SCAN_PDPS + 10)` so a request regression fails the run instead of only appearing in an attachment.
- S7. `05:73-75`: after a test timeout, `finally` runs against already-disposed fixtures and `putRulesBack` throws (copy only, harmless, but the error hides the timeout). Guard with try/catch.
- S8. `real-scan-job.ts:32`: `/api/jobs/:id` response status unchecked; a 404/500 JSON loops until the 90 s stall guard. `expect(res.ok())`.
- S9. Browser allow-list (`real-e2e-test.ts:43`) lets any loopback port through, including the user's app on 3000; restrict to the run's own origin (`new URL(run.baseUrl).host`).
- S10. `docs/dev-setup.md` (444 lines) is over the 200-line rule; split the "E2E on real data" section into `docs/e2e-real-data.md` and link it.

### Edge Cases Turned Up
- Live DB newer than the checkout -> `IncompatibleSchemaError` in the snapshot step (clean abort, dir removed): fine.
- `readonly` WAL read may create `-shm` next to the live DB (not content): "never written" is true for content, not strictly for sidecar files.
- Copy contains `odoo_imports` rows whose stored files do not exist in the run dir; scan/check call `ensureOdooLoaded` (worker/jobs/scan.ts:20-27). Plan reports two green runs; not re-proven here.
- Scan sees 64 grid products while Shopify lists 3 (docs mention it): probe size is a poor predictor; only the 80-cap protects (W6).
- Windows: `realpath.native` + lower-case in the guard is right (handles 8.3 `DANGX~1` temp paths); `SIGTERM` is a hard kill; OneDrive path for `.next-e2e-real` and `test-results-real` causes sync churn (W8).
- 409 on `POST /api/jobs` is accepted by `startJob`/`runCheckJob`: the body then carries `job.id` (route.ts:46), so joining an existing job is consistent.

### Done Well
- Live access strictly `readonly`; `VACUUM INTO` through the app's own `backupDatabase` (integrity check included); queued/running jobs cancelled and lock cleared in the COPY only, with a post-condition check (`real-database-snapshot.ts:44-45`).
- Every environment variable that decides data/host is set explicitly (real-app-environment.ts), so a shell/`.env.local` value cannot redirect the worker (`loadLocalEnv` never overrides set variables, even empty ones).
- Run-dir containment test with realpath normalisation and a mutual-overlap check (`live-data-safety-guard.ts:44-54`).
- 429 handling thought through: one preflight, never retried, `redirect: 'manual'`, strict mode as an escape from silent skips, serial mode so one block stops later scans.
- Progress-based wait (stall + hard cap) instead of a count-based timeout (`real-scan-job.ts:18-48`).
- Assertions are structural and tied to read models/SQL, not constants; rules change restored in `finally` through the snapshot diff (`putRulesBack` writes only if something differs).
- `next.config.ts` default is byte-for-byte the old behaviour; `.gitignore`, eslint and tsconfig updated consistently; typecheck and lint are clean; all new files are under 110 lines.

### Actions In Order
1. W1: probe returns a blocked state, trips the breaker, stops probing; 1.5 s pace; preflight 3xx handling.
2. W2 + W3: validate the CF header with the app's validator; never echo `e.message`; no CF header on `E2E_REAL_PREFLIGHT_URL`, loopback only.
3. W4: set `PDP_DATA_DIR`/`PDP_AI_QUEUE_DIR` of the run in the setup process; check where `data/pdp-audit.db` of this worktree came from.
4. W7 + W6: detect html_error floods after a scan; verify/await the cancel; reject over-cap `E2E_REAL_COLLECTIONS` before scanning.
5. W5: egress-guard canary in the setup.
6. W8: move Excel/Odoo copies out of the project tree (run dir) or delete in `finally`.
7. W10: strict turns data skips into failures; widen spec 05's target search.
8. W9, W11, W13: strict + recent-429, timezone source, next-env.d.ts restore, teardown try/finally.
9. W12 docs fixes; then S1-S10.

### Numbers
- Type coverage: not measured; `tsc --noEmit` = 0 errors for the whole project (includes uncommitted files of the other work stream).
- Test coverage: n/a (E2E suite); real run not executed in this review.
- Lint findings: 0 (eslint on tests/e2e-real, playwright.real.config.ts, next.config.ts).
- `any` without justification: 0 in the reviewed files (casts are `as` on JSON/SQL rows).

### Plan acceptance (plans/261203-1000-real-data-playwright-e2e/plan.md)
- Opt-in, not in CI / `npm run test:e2e`: met (own config + script; vitest include list excludes tests/e2e-real; offline config testDir is tests/e2e).
- Copy by `VACUUM INTO` over a readonly connection, never writes the original: met by code reading.
- Own distDir, default unchanged, no `.next` write: met (next.config.ts:10), with the `next-env.d.ts` side effect (W11).
- Scan 1-2 small collections, app pace, 429 policy preflight + breaker + strict: partly met (W1, W7 leave fail-open edges).
- Invariant-based assertions, undo restores: met; skip paths weaken it (W10).
- "Two green runs", BUILD_ID unchanged, port 3000 still usable: not re-proven here (would hit the real site).

### Still Unresolved
- Origin of the empty migrated `data/pdp-audit.db` (+wal at 11:51) in this worktree (W4).
- Whether the loader dedupes SKUs (S5) and whether `check` after `ensureOdooLoaded` touches `odoo_imports` files absent from the copy: not verified.
- Whether a real run on a machine with `PDP_TIMEZONE` different from the OS zone passes spec 02 (W9c): not run.
