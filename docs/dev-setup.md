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
| `npm run worker` | Background worker (poll 2 s, heartbeat 10 s) |
| `npm run build` | `next build` |
| `npm run lint` / `typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Required suites only (`vitest.required.ts`); this is the CI gate |
| `npm run test:ported` | Every suite under `tests/unit` and `tests/parity` |
| `npm run test:parity` | `tests/parity` only |
| `npm run test:e2e` | Playwright (suites arrive in phase 10) |
| `npm run db:generate` | `drizzle-kit generate` after a schema change |
| `npm run db:migrate` | Create / migrate the database file |
| `npm run db:backup` | Placeholder, implemented in phase 06 |

A new suite joins `npm test` by adding its glob to `requiredSuites` in `vitest.required.ts` once it is green.

## Environment

Copy `.env.example` to `.env.local` (git-ignored). Next.js reads it itself; the worker and `db:migrate` load it via `process.loadEnvFile`. Variables already set in the shell win. `PDP_DATA_DIR` moves the database, uploads and backups (default `./data`, git-ignored).

## Database

- Schema lives in `lib/db/schema/*.ts` (13 tables). Change the schema, then `npm run db:generate` and commit the SQL in `lib/db/migrations/`.
- Pragmas on every connection: `journal_mode=WAL`, `busy_timeout=5000`, `foreign_keys=ON`, `synchronous=NORMAL`. WAL refuses to start on a network share; keep `PDP_DATA_DIR` on a local disk.
- One connection per process (`getDbHandle()` in `lib/db/client.ts`, cached on `globalThis` for HMR, opened lazily so `next build` never touches the file). Use Drizzle (`getDb()`); the raw handle (`getSqlite()`) is only for pragma, `VACUUM INTO` and the job claim.
- Web and worker starting together on a fresh file is safe: the WAL switch and the migration both retry on `SQLITE_BUSY` (covered by a test).
- Keys use `sku`, which holds the product key: the SKU, or the handle when a product has no SKU.

## Worker

- `worker/claim.ts`: one atomic `UPDATE ... RETURNING` claims the oldest queued job, and only when no job is running.
- Heartbeat every 10 s while a handler runs. Before each claim the worker fails any `running` job without a heartbeat for 60 s (`worker restarted`), so a crashed worker cannot block the queue.
- SIGINT / SIGTERM: the running job is marked `failed` ("stopped"), the handler's `AbortSignal` fires, the DB closes. A second signal exits immediately.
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
npm test                                      # WAL + worker claim of a noop job + 100-round claim race
npm run build
```

Optional end-to-end with the real worker:

```powershell
$env:PDP_DATA_DIR = "$env:TEMP\pdp-smoke"
npm run db:migrate
npm run worker        # leave running; enqueue a noop job from a second shell, expect status done
```

Record the date, Windows version, Node version and result here when done.
