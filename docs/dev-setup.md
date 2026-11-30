# Dev setup

Single local user, SQLite only. Node 24 (see `.nvmrc`; `engines` rejects other majors).

## First run

```bash
nvm use            # or install Node 24
npm ci
npm run db:migrate # creates data/pdp-audit.db (WAL) and applies migrations
npm run dev        # web on http://127.0.0.1:3000
npm run worker     # in a second terminal: claims jobs from the queue
```

Check: `curl http://127.0.0.1:3000/api/health` returns `{"ok":true,"db":{"journalMode":"wal"},...}`.

Opening the database (web or worker) also applies pending migrations, so `db:migrate` is only needed to prepare the file ahead of time.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` / `start` | Next.js on 127.0.0.1:3000 |
| `npm run worker` | Background worker (`worker/main.ts`; poll 2 s, heartbeat 10 s) |
| `npm run build` | `next build`. Needs network: `next/font` downloads Montserrat, Fira Sans and Fira Code from Google at build time (see `docs/design-system.md`) |
| `npm run lint` / `typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Required suites only (`vitest.required.ts`, list below); this is the CI gate. Includes the parity suites (`tests/parity`): the committed sample always, the full golden set too where `tests/fixtures/golden/large/` exists (whole run ~20-25 s) |
| `npm run test:ported` | Every suite under `tests/unit` and `tests/parity`, including the ported Python tests. **Exits 1 by design today: the 8 ported tests of `tests/unit/image-check` are red** (`NotImplementedYet`, `lib/image-check/*`) until phase 09 writes that module; everything else must pass |
| `npm run check:port-map` | Proves each of the 249 pytest node ids in `tests/fixtures/golden/pytest-ids.txt` has exactly one ported Vitest test and that `tests/port-map.json` matches (exit 1 on missing, extra, duplicated or stale entries). Runs the ported files, so their red results are expected; only the mapping sets the exit code. CI runs it before `npm test` |
| `npm run test:parity` | `tests/parity` only: the TypeScript checks against the Python golden results, see [Parity with Python](#parity-with-python) |
| `npm run test:e2e` | Playwright (suites arrive in phase 10) |
| `npm run db:generate` | `drizzle-kit generate` after a schema change |
| `npm run db:migrate` | Create / migrate the database file |
| `npm run db:backup` | Back up the app database (`VACUUM INTO <data dir>/backups/audit-<time>.db`, integrity-checked, newest 10 kept) |
| `npm run db:migrate-python -- --from <audit.db> [--dry-run] [--force]` | Copy the Python tool's database in (cutover). Refuses a target holding data the new app wrote unless `--force` (backup first); see `docs/decisions/python-deviations.md` |

A new suite joins `npm test` by adding its glob to `requiredSuites` in `vitest.required.ts` once it is green. Required today:

| Glob | Phase |
|---|---|
| `tests/unit/db/**`, `tests/unit/worker/**` | 01 |
| `tests/unit/py-compat/**`, `tests/unit/rules/**`, `tests/unit/domain/**` | 02 |
| `tests/unit/ui/**` | 07 |
| `tests/unit/fetch/parse-description-and-pdp.test.ts`, `tests/unit/sources/odoo-export-and-license.test.ts`, `tests/unit/{fetch-extra,sources-extra}/**` | 03 |
| `tests/unit/{price,naming,description,checks-extra}/**`, `tests/parity/**` | 04 |
| `tests/unit/fetch/storefront-polite-client.test.ts`, `tests/unit/{scan,season,jobs-extra,scan-extra,season-extra}/**` | 05 |
| `tests/unit/{signoff-extra,views-extra,migrate-extra}/**`, `tests/unit/web/web-done-and-reviews.test.ts`, `tests/unit/web/web-filters-dashboard-export.test.ts` | 06 |
| `tests/unit/pages/**`, `tests/unit/web/web-routes-and-pages.test.ts` | 08 |

Not required yet (red until their phase): `tests/unit/image-check` (phase 09). A ported assertion is never weakened to turn green; a deliberate difference from Python is recorded in `_deviations` of `tests/port-map.json` (see its `_rule`).

## Parity with Python

`tests/parity` runs the 17 checks over Python product inputs and compares all six result fields of every `(handle, check_item)` row with the golden rows Python produced, with no normalisation. `tests/parity/allowed-diffs.yaml` is empty and `allowed-diffs-empty.test.ts` fails the moment an entry appears.

| Run | Data | Where |
|---|---|---|
| Sample | Committed: 111 products x 17 checks (every `(check_item, status)` pair of the full set) | Always, so also in CI (`npm test`) |
| Full golden set | `tests/fixtures/golden/large/` (git-ignored): 8,257 products x 17 = 140,369 rows, plus the catalog indexes against `index-stats.json` | Local only; skipped when `large/` is absent. `npm run test:parity` takes ~14 s with it |
| DB reader | The golden `audit.db` snapshot read through `lib/migrate/python-db-reader.ts`, same assertions | Only with `PARITY_PYTHON_DB` set |

```bash
npm run test:parity                                  # sample + full set if large/ exists
PARITY_PYTHON_DB=/path/to/audit-snapshot.db npm run test:parity   # also the DB-reader run
```

`PARITY_PYTHON_DB` must be the pristine snapshot the fixtures were exported from, not the live `audit.db` of the Python tool: the test checks its sha256 against `large/MANIFEST.json` (`source.audit_db.snapshot_sha256`) and fails on a mismatch. `large/` is regenerated with the scripts in `scripts/python` (see its README). Reports land in `tests/parity/out/`. Indexes (peer prices, name index) are therefore proven only on a machine that has `large/`; CI proves the sample.

Differences found while porting and kept on purpose: `docs/decisions/python-bugs-found.md`. Why cheerio: `docs/decisions/html-parser.md`.

## Odoo export: worker only

Loading or validating an Odoo `.xlsx` (`XlsxOdooSource.load`, `validateOdooFile`, `readFirstSheet`) unpacks the whole workbook in memory. On the real 6 MB export (19k products) that costs ~2.3 s of blocked event loop and ~0.8 GB RSS, so it must run only in the worker, one file at a time, never in a route handler. A route calls `guardXlsxArchive` (`lib/sources/xlsx-archive-guard.ts`) instead: it reads only the zip central directory (~9 ms) and refuses oversized or malformed archives, then enqueues the job. The worker repeats the guard before loading.

## Files copied from the Python tool

`rules/**`, `config/**` and `docs/business-rules/**` are byte-identical copies, pinned by sha256 in `tests/unit/rules/copied-files-sha256.json`. Do not edit or reformat them here. `.gitattributes` forces LF (`text eol=lf`) on these folders and on `lib/db/migrations/**`, so a Windows checkout does not turn them into CRLF and break the hashes. The YAML is also compared with the live Python original when `../lovepop-pdp-audit` sits next to this checkout; the business-rule docs are pinned by the committed hash only (they change daily in Python).

`AGENTS.md` and `.claude/` are git-ignored (generated agent instructions and local agent memory); do not commit them.

## Environment

Copy `.env.example` to `.env.local` (git-ignored). Next.js reads it itself; the worker and `db:migrate` load it via `process.loadEnvFile`. Variables already set in the shell win. `PDP_DATA_DIR` moves the database, uploads and backups (default `./data`, git-ignored). `PDP_TIMEZONE` (IANA name, e.g. `Asia/Ho_Chi_Minh`) sets the zone used for stored timestamps; default is the machine zone, like the Python tool.

| Variable | Status |
|---|---|
| `PDP_DATA_DIR`, `PDP_TIMEZONE` | Read today (`lib/db/paths.ts`, `lib/db/time.ts`). Empty = default |
| `LOVEPOP_BASE_URL` (default `https://www.lovepop.com`) | Storefront origin for `lib/fetch` (staging or a local fake); read in `lib/fetch/fetch-config.ts` |
| `CF_SECRET_HEADER_NAME`, `CF_SECRET_HEADER_VALUE` | Cloudflare bypass header issued by IT. Read by `PoliteClient` and sent only to the `LOVEPOP_BASE_URL` origin (https; plain http only to localhost). Either one empty = no header. Set but malformed (name not an HTTP token, value not printable ASCII / over 1024 characters) = `SecretHeaderConfigError` when the client is created, naming the variable and never echoing the value. Keep the value only in the git-ignored local env file; never commit or log it |
| `CONSTRUCTOR_KEY` | Optional override of the Constructor.io fallback key, used only when a page shows none (`lib/fetch/fetch-config.ts`; Python `CONSTRUCTOR_KEY`). Not in `.env.example` |
| `CONSTRUCTOR_URL` | Optional: Constructor.io origin (default `https://ac.cnstrc.com`), e.g. a local stub to run an offline scan end to end without network. Read when `lib/fetch/fetch-config.ts` loads; the worker and the CLI load the local env files first (`lib/db/load-local-env-on-import.ts`). The Cloudflare secret header is never sent there |
| `PDP_ODOO_XLSX` | Test only: path of the real Odoo export for `tests/unit/sources-extra/odoo-golden-parity.test.ts`. Default `../lovepop-pdp-audit/data/odoo/Product_product.template_2026-11-11.xlsx`; the test skips when the file or `large/odoo-parse.jsonl` is missing |
| `PARITY_PYTHON_DB` | Test only: golden `audit.db` snapshot for the DB-reader parity run, see below |

`.env.example` must stay free of real values; it is the only tracked env file.

## Database

- Schema lives in `lib/db/schema/*.ts` (13 tables). Change the schema, then `npm run db:generate` and commit the SQL in `lib/db/migrations/`.
- Pragmas on every connection: `journal_mode=WAL`, `busy_timeout=5000`, `foreign_keys=ON`, `synchronous=NORMAL`. WAL refuses to start on a network share; keep `PDP_DATA_DIR` on a local disk.
- One connection per process (`getDbHandle()` in `lib/db/client.ts`, cached on `globalThis` for HMR, opened lazily so `next build` never touches the file). Use Drizzle (`getDb()`); the raw handle (`getSqlite()`) is only for pragma, `VACUUM INTO` and the job claim.
- Web and worker starting together on a fresh file is safe: the WAL switch and the migration both retry on `SQLITE_BUSY` (covered by a test).
- Timestamps: one helper, `nowIso()` in `lib/db/time.ts`, identical to Python `db.now_iso()`: local naive time `YYYY-MM-DDTHH:MM:SS` (no `Z`, no fraction). Python compares these strings, so never write `toISOString()` to the database. Zone = machine zone or `PDP_TIMEZONE`; do not change it once data exists.
- Keys: `products` is keyed by `handle` (like Python); `sku` is an indexed, non-unique column with the real SKU (NULL if none), so two handles may share a SKU. `collection_products` is keyed by `(collection, handle)`. `check_results` is keyed by `(handle, check_item)` and `image_checks` by `handle`, exactly as Python (the handle survives SKU edits and duplicate SKUs). Only `reviews` (`product_key`) and `signoffs` (`sku`) use the product key `sku || handle` (Python `signoff.product_key`, an empty SKU counts as missing), derived in code.
- `products.price` / `compare_at_price` are always floats in Python (`19.0`); the fingerprint must format them as floats by field name. `odoo_products.data_types` records the Python type of every field as a path map (`int|float|str|bool|None`, keys like `retail_price` or `components[0].qty`, same as the fixtures' `python_types`) because JSON loses `19.0` vs `19`; phase 06 must derive it from Python's raw values before `JSON.parse` (see the comment in `lib/db/schema/odoo.ts`).
- Before applying a pending migration to a database that already has data, `runMigrations` copies it to `<data dir>/backups/pre-migrate-<time>-<pid>.db` (`VACUUM INTO`). Drizzle is forward-only. To restore: stop the web app and the worker, delete `<db>-wal` and `<db>-shm` next to the database (stale WAL frames would be replayed onto the restored file), then copy the backup over the database file.
- Until the first release there is no production database, so `0000_init` is edited in place (and regenerated) when the schema changes. `runMigrations` compares the applied migrations with the bundled ones (hash and timestamp) and refuses a mismatch with "created by an incompatible pre-release schema": back up and delete the database (and its `-wal` / `-shm`), then run `npm run db:migrate`. After the first release, schema changes are new numbered migrations only. Only lock/busy errors are retried during migration; every other migration error is thrown.

## Request guards (pages and API)

No login: the app is bound to 127.0.0.1. Two layers, one Host parser (`lib/http/loopback-host.ts`):

- `proxy.ts` (Next 16's proxy, formerly middleware) runs before **every** request, pages, RSC fetches, `_next/static` and API
  alike (no matcher: nothing is excluded). A `Host` header that does not name a loopback host (`127.0.0.1`, `localhost`,
  `[::1]`, any port), a malformed one (`127.0.0.1:3000@evil.example`) or none gets a plain-text 403 ("This app only answers
  on localhost.") and no page is rendered. This blocks DNS rebinding: a page on `evil.example` whose name now resolves to
  127.0.0.1 still sends `Host: evil.example`.
- API routes (`lib/jobs/request-guards.ts`) check the Host again (so a handler called in-process is guarded too) and answer
  403 `{error}` unless its `Origin`, when present, is that same host and port, and it is not labelled `Sec-Fetch-Site: cross-site`.
Next 16 builds `request.url` from its bind address (always `localhost`), so the guard never trusts it. A page opened on
`http://127.0.0.1:3000` therefore calls the API on `127.0.0.1` only (and `localhost` on `localhost`). curl and the CLI send no
Origin and pass. Mutations require `application/json` (415 otherwise); bodies over the limit (16 KB for `POST /api/jobs`,
1 MB elsewhere) are refused on `Content-Length` before anything is read, or as soon as a body without one passes it (413).
The Odoo upload is multipart and requires `Content-Length`.

## Worker

- `worker/claim.ts`: one atomic `UPDATE ... RETURNING` claims the oldest queued job, and only when no job is running.
- Singleton: `start()` takes a lock row in `meta` (`worker_lock`: pid + heartbeat). A second worker is refused (`Another worker is already running (pid N, last heartbeat ...)`, exit code 1); the message also says how to clear a lock left by a crash (wait for the 10 minute expiry, or run `DELETE FROM meta WHERE key = 'worker_lock'` with the web app stopped).
- Clearing a stale lock by hand needs a SQLite client opened on `<data dir>/pdp-audit.db`. The repo provides no script or npm command for it, and Windows does not ship the `sqlite3` CLI. Without a client, waiting out the 10 minute expiry always works (a lock whose pid is dead is taken over at once anyway). A lock whose pid is dead is taken over at once; a live pid with a heartbeat older than 10 minutes counts as a recycled pid.
- Recovery happens once, at startup, after the lock is held: every job still `running` belonged to a dead worker and is failed (`worker restarted`). The poll loop never recovers anything, so a live job with a starved heartbeat timer is never failed.
- Heartbeat every 10 s while a handler runs; `progress()` also writes `heartbeat_at`. If a heartbeat or progress update touches 0 rows (job failed externally), or the heartbeat fails 3 times in a row, the handler's `AbortSignal` fires (a single transient `SQLITE_BUSY` is logged and retried), `progress()` throws, and a result that cannot be saved is logged ("no longer running"), not dropped silently.
- Stop signals: SIGINT, SIGTERM, SIGHUP and (Windows) SIGBREAK mark the running job `failed` ("stopped"), fire the handler's `AbortSignal`, release the lock and close the DB. A second signal exits immediately.
- Add a job type: extend `JOB_TYPES` and register a handler in `worker/handler-registry.ts`.

## better-sqlite3

Pinned to an exact version (`13.2.0`). Since v13 the npm package ships prebuilt N-API binaries (including `win32-x64`) and has no install script, so no download or compile is needed.

Catch: `npm ci` still runs `node-gyp rebuild` for it (npm ignores `gypfile: false` for lockfile installs), which needs a C++ toolchain on Windows. `.npmrc` therefore sets `ignore-scripts=true`; no dependency needs an install script. Verified on a clean `npm ci`: no `node_modules/better-sqlite3/build` folder appears and all checks pass. If a dependency ever needs a postinstall step, run it explicitly (e.g. `npx playwright install`).

If a future bump breaks the prebuilds, fall back to `node:sqlite` (built into Node 24) or Drizzle's libsql driver.

## Windows smoke check (not yet run)

Status: **not yet run.** There is no Windows machine or GitHub remote yet. The CI workflow (`.github/workflows/ci.yml`) already runs the same checks on `windows-latest`; it gives this result as soon as the repo is pushed.

To run it by hand on a Windows machine (PowerShell, Node 24 installed):

```powershell
git clone <repo> pdp-audit-web; cd pdp-audit-web
npm ci                                        # must finish without compiling (no node-gyp, no Python / Visual Studio)
Test-Path node_modules\better-sqlite3\build   # expect False
npm run db:migrate                            # opens the DB in WAL mode
npm test                                      # WAL + 100-round claim race + real worker process (claim noop; on Windows SIGINT just ends it)
npm run lint; npm run typecheck
npm run build                                 # needs network (Google Fonts at build time)
```

Optional manual worker check (there is no CLI to enqueue a job yet; `npm test` already covers the claim path with a real worker process):

```powershell
$env:PDP_DATA_DIR = "$env:TEMP\pdp-smoke"
npm run worker        # expect "[worker ...] starting, database ...\pdp-smoke\pdp-audit.db"; Ctrl+C should log "stopping", then "stopped"
```

Record the date, Windows version, Node version and result here when done.
