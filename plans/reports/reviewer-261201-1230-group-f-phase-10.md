# Review group F (phase 10) - reviewer, 2026-12-01

Scope: commits 0188038..e940c67 (group F only), 64 files, ~3160 lines. Depth: recent. Read-only. Targeted checks only
(no full E2E): action SHAs via gh, better-sqlite3 tarball content, read-only open of a WAL copy, migrate + compare:python
on a copy of the golden snapshot in the scratchpad.

## Assessment
Solid. No critical finding. Supervision, bat files, CI/nightly and the E2E harness hold up under the focus list. Open
items are small: one real hang in the health probe, one doc claim that is not literally true (read-only open of a WAL
database creates empty sidecar files), and Windows paths that stay unrun (documented as such by the author).

## Critical
None.

## Warning
W1 scripts/start/start-plan.ts:73-90 (isHealthy / waitForHealthy): `fetch` has no timeout. If something on the port
accepts the connection but never answers, isHealthy blocks (undici default ~5 min) before the 60 s deadline in
waitForHealthy is checked, and the first "already running?" probe in start.ts:44 can hang the launcher silently.
Fix: `fetchFn(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(2000) })` in the default path (tests keep injecting fetch).

W2 scripts/compare-with-python.ts:34 and lib/migrate/python-db-reader.ts (same pattern); claims at compare-with-python.ts:2,
docs/parallel-run-log.md:25, docs/cutover-checklist.md:62 ("never writes", "read-only"). `{ readonly: true, fileMustExist: true }`
is real (no row is written), but on a WAL-mode database whose -wal/-shm are absent SQLite creates empty `audit.db-wal` and
`audit.db-shm` next to it. Reproduced on a copy of the Python audit.db (journal_mode wal): after one read-only open,
audit.db-shm (32 KB) and audit.db-wal (0 B) appeared. After a clean Python shutdown (cutover step 1) these files are
usually absent, so the cutover migration creates them in the Python folder. No data change, Python recreates/removes them,
but "the Python folder is never changed" is not literally true, and a read-only folder would make the open fail.
Fix: reword to "no row of the Python database is changed (empty -wal/-shm files may appear)"; optional: if neither
sidecar exists and the directory is not writable, read from a temp copy.

W3 scripts/start/supervise-children.ts:55 + start.ts:73 (Windows only, unrun): when one child dies on its own, the other
gets `kill('SIGTERM')`, which on Windows is TerminateProcess. A killed worker never releases its lock and leaves its job
`running`. Self-heals (dead pid = free lock; a `running` job at start means a dead worker), so no data risk, but the
criterion "stopping it releases the worker lock" is only true on the Ctrl+C / console-close path there. Console close gives
Node about 10 s before Windows ends the process, so a long in-flight job also keeps its lock. Fix: say so in
docs/dev-setup.md "Windows: still to verify" (cheapest), or have the launcher call `clearWorkerLock` once the worker pid is gone.

## Suggestion
S1 tests/e2e/support/global-setup.ts:50-57, seed-run-directory.ts:62-72: temp run dir (golden copy + migrated DB, ~200 MB,
private TLS key) is only removed by the teardown. If seed, build or startApp throws, it stays. try/catch + `fs.rmSync` unless E2E_KEEP_RUN_DIR=1.
S2 Start PDP Audit.bat: Ctrl+C in cmd ends with "Terminate batch job (Y/N)?" after node stops. README already says close the window; fine.
S3 Both bat files repeat the Node 24 check (DRY); acceptable for two double-click files.
S4 start.ts: POSIX children are `detached`. If the launcher itself is SIGKILLed, web and worker are orphaned (the `exit` hook cannot run). Dev machines only.
S5 package.json overrides (eslint-plugin-import / jsx-a11y / react forced onto eslint 10): not in this group's diff, but group F added the `npm ls --all` peer step that guards it. Add a canary (a fixture with a known jsx-a11y violation that must be reported) so a plugin that silently no-ops on eslint 10 is noticed.
S6 nightly.yml upload steps: playwright-report/ and test-results/ (traces) carry golden product data; 7-day retention is fine for a private repo, confirm it is private.
S7 export-reviews: the apostrophe neutraliser (OWASP-accepted) stays visible in Excel and in the data; documented in cutover-checklist.md:52.

## Edge cases turned up
- Two launchers while the first is still starting: the second runs migrate and, if the build id file is absent, a second `next build` over the first one's. Rare.
- Port taken by a non-PDP program: web exits EADDRINUSE, supervisor stops the worker, launcher prints "Stopped (exit code 1); the reason is in the lines above". The "set PDP_PORT" hint (start.ts:92) is not shown on this path (stopped already true); README troubleshooting covers it.
- Invalid PDP_PORT: `appPort` throws, caught in main().catch, "fatal: PDP_PORT must be ...". OK.
- worker:unlock (not in this diff): a live worker whose event loop is blocked more than 30 s has a stale heartbeat and is cleared without --force. Pre-existing, low.
- Browser open: argv array, no shell, URL built from a fixed host and a validated number: no injection; folder names with spaces or quotes never reach a shell. Windows `cmd.exe /c start "" url` correct.

## Verified (focus list)
1. start.ts: SIGINT/SIGTERM/SIGHUP/SIGBREAK all stop both; second signal kills; 10 s grace then SIGKILL; `exit` hook kills strays; Windows console signals reach the children so the supervisor only waits (no TerminateProcess on the user path); POSIX children get exactly one SIGTERM (worker's second-signal-exits-now rule respected). Health timeout 60 s, abort on child death. Lock release rests on worker/main.ts handlers (unchanged).
2. bat: `cd /d "%~dp0"`, every path quoted, `where node`, `for /f tokens=1 delims=.` yields `v24`, errorlevel after every step, `call` for npm, CRLF via .gitattributes + test. ignore-scripts claim checked: better-sqlite3 13.2.0 tarball ships `prebuilds/` (darwin, linux, linuxmusl, win32 x64/arm64 .node), `gypfile:false`, no install script, so the binary is present with scripts off. Lockfile packages with install scripts: esbuild (x3) and fsevents only, all on the CI allowlist. First run (tsx missing -> setup) vs next runs correct; a half-finished setup is repaired because start.ts builds when BUILD_ID is missing.
3. CI/nightly: all four action SHAs exist and match the tags in the comments (checkout v7.0.1, setup-node v7.1.0, cache v6.1.0, upload-artifact v7.0.2, checked with gh). `permissions: contents: read`; timeout-minutes on every step and job; windows-latest in the CI matrix (not yet run: no remote). GOLDEN_LARGE_URL only in the env of the download step, never echoed; `sha256sum --check --strict`; empty secret or variable fails the step; `cp -R` of a missing `large/` fails (bash -e); PDP_REQUIRE_LARGE=1 turns skips into failures (test exists).
4. compare:python: real read-only open (see W2). On a copy of the golden snapshot migrated in the scratchpad: 0 differences, exit 0, totals 156/696/112 on both sides (trivially equal right after a migration, as the checklist says). export-reviews: read-only; neutraliser covers `= + - @ TAB CR`, applied before quoting, BOM + CRLF. worker-unlock refuses a live, fresh holder without --force and runs in an IMMEDIATE transaction. Migrate cause text (not in this diff) appends driver messages only.
5. E2E: egress guard patches net.Socket.prototype.connect so fetch/undici/https all pass through it, hostname refused before DNS, loopback only, preloaded via NODE_OPTIONS into web and worker only (build step explicitly without it). Golden DB: sha256-checked, then only `copyFileSync`; migration works on the copy. No NODE_TLS_REJECT_UNAUTHORIZED anywhere; NODE_EXTRA_CA_CERTS only in the child env; `ignoreHTTPSErrors` only in one spec. Per-test fixture fails on browser outside hosts, unknown stub paths and server egress. No waitForTimeout / .only / skip in specs.
6. overrides: see S5.
7. README / checklist: every command exists in package.json (start:all, compare:python, export:reviews, db:migrate-python flags --from/--to/--dry-run/--force/--no-http-cache, db:backup prints the file, worker:unlock); the Python folder has its own Start PDP Audit.bat for the rollback; Vi's confirmation block is empty. Only caveat is W2.
8. Sizes: no changed code file over 200 lines (largest under 150). DRY: the egress-log line reader exists twice (global-setup.ts, e2e-test.ts); trivial.

## Done well
- Pure start-plan separated from side effects and unit-tested; supervisor takes fakes.
- Stub server fails loudly on any unknown path; egress guard plus browser guard are two layers.
- Nightly fails (never skips) on missing secret, variable, hash or fixtures.
- Docs state honestly what is not yet run on Windows.

## Actions in order
1. W1 timeout on the health probe.
2. W2 reword the "never writes" claims.
3. W3 document or handle the Windows hard-kill path; run the Windows checklist on Vi's machine.
4. S1 clean the E2E run dir on setup failure.
5. S5 lint canary.

## Numbers
Type coverage, test coverage and lint counts come from the tester's gates; not re-run here.

## Still unresolved
- Windows runtime of start.ts, both bat files and the CI windows-latest job: never run (no Windows machine, no remote).
- Lighthouse accessibility >= 95 (Dashboard, Collection detail): no artifact in the repo; I did not run it. Tester report is the source.
- Full E2E pass and 0 egress: not run by me; tester report is the source (harness design reviewed above).

---

# Re-inspection (HEAD 28c3433, after fixes 8536165..28c3433)

Checked: diff of each fix, their tests (targeted run: private-copy + packaging-extra, 14 files, 56 passed, 2 skipped),
compare:python again on a golden copy, tester report tester-261201-1200-group-f-phase-10-final.md.

## Warnings: all closed
- W1 closed (8536165): `AbortSignal.timeout(2000)` per probe, covers headers and body; HealthFetch type, test added.
- W2 closed (37d9212): `openPythonDb` copies audit.db and its -wal into a private temp dir, stat-stamps both and repeats the
  copy up to 3 times if either changed (no torn pair), opens the copy read-only, deletes the dir on close and on open failure.
  Used by migration, compare:python and parity. I re-ran compare on a copy with no sidecars: 0 differences, exit 0, no
  -wal/-shm created, no temp copy left. The test checks the folder sha256 before/after for a clean WAL db, rows only in
  the -wal, a read-only folder and a missing file. Cost: one ~100 MB temp copy per run (fine).
- W3 closed by design (8854c2b, 28c3433): worker spawned with an IPC channel, stopped by `{type:'shutdown'}` on every
  stop path and OS; SIGTERM only if the channel is closed or the send fails; worker/main.ts removes its listener so the
  channel does not keep it alive; the signal path and the message share one idempotent stop (second *signal* still exits).
  Windows still not run on a real machine.
- S1, S5, S6 closed (73f6481 run dir deleted on any setup failure; 193f250 lint canary for jsx-a11y/react/import/react-hooks;
  b8dd0e1 artifact retention 1 day). S4 documented.

## New suggestion
- worker/main.ts: when the launcher is SIGKILLed the IPC channel closes; `process.on('disconnect', () => stop(...))` would
  stop the orphaned worker gracefully for free (only matters if the worker was started by the launcher; standalone
  `npm run worker` has no channel). Defer.

## Judgement of the tester's three concerns
1. Typed-search filter 319-382 ms vs 200 ms: 250 ms is the deliberate debounce; the work after it is 69-132 ms, on a 758-product
   collection (spec says 500). Checkbox/select 98-137 ms. Not one of the nine group-F criteria (it is a phase-08/10 target).
   Defer: write in docs/dev-setup.md that the target is measured after the debounce (or cut the debounce if Vi prefers).
2. 438 aborted cdn.shopify.com requests: Playwright aborts them inside the browser route, before any network I/O; the
   server side has 0 egress and 0 requests to lovepop.com. Not a leak. Reject as defect; add one sentence to dev-setup.md
   defining "no request" so the count is not misread.
3. Nightly positive path unproven: negative paths proven by the tester, steps read by me (sha256 --strict, cp of missing
   large/ fails, PDP_REQUIRE_LARGE=1). Defer: trigger one workflow_dispatch run after the secret and variable are set.

## Updated verdict
SEALED, score 9, 0 critical, riskGate signoffRequired true / humanSignedOff false (a human must sign off). Lighthouse 100/100,
E2E 13/13 x2 and all gates exit 0 are the tester's results, not re-run by me.

## Still unresolved
- Windows runtime (launcher, both bat files, CI windows-latest) never run.
- Nightly positive path; filter-debounce wording in docs; "no request" definition in docs.
