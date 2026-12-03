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

Jobs started from the web (scan, refresh, Odoo upload, holidays) wait in the queue until a worker runs; the [CLI](#command-line) runs its own jobs when no worker is up. For a production build run `npm run build` once, then `npm start` (same address, `127.0.0.1:3000`) next to `npm run worker`, or `npm run start:all`, which does all of it in one window (see [Launcher](#launcher-start-pdp-auditbat-and-npm-run-startall)).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` / `start` | Next.js on 127.0.0.1:3000 |
| `npm run worker` | Background worker (`worker/main.ts`; poll 2 s, heartbeat 10 s) |
| `npm run start:all [-- --build] [-- --no-browser]` | The launcher (`scripts/start.ts`, what `Start PDP Audit.bat` runs): migrate and seed an empty database's rules (`db:migrate --require-rules`: no start without rules), build if there is none, web + worker, browser. See [Launcher](#launcher-start-pdp-auditbat-and-npm-run-startall) |
| `npm run worker:unlock [-- --force]` | Clear a worker lock left by a crash or a reboot, see [Worker](#worker) |
| `npm run build` | `next build`. Needs network: `next/font` downloads Inter from Google at build time (see `docs/design-system.md`) |
| `npm run lint` / `typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Required suites only (`vitest.required.ts`, list below); this is the CI gate. Includes the parity suites (`tests/parity`): the committed sample always, the full golden set too where `tests/fixtures/golden/large/` exists (whole run ~35 s) |
| `npm run test:ported` | Every suite under `tests/unit` and `tests/parity`, including the ported Python tests. All of them pass since phase 09 (the last red ones were the 8 image-check tests); anything red is a regression |
| `npm run check:port-map` | Proves each of the 249 pytest node ids in `tests/fixtures/golden/pytest-ids.txt` has exactly one ported Vitest test and that `tests/port-map.json` matches (exit 1 on missing, extra, duplicated or stale entries). Runs the ported files, so their red results are expected; only the mapping sets the exit code. CI runs it before `npm test` |
| `npm run test:parity` | `tests/parity` only: the TypeScript checks against the Python golden results, see [Parity with Python](#parity-with-python) |
| `npm run test:e2e` | Playwright E2E (`tests/e2e`, no network) |
| `npm run test:e2e:real` | Playwright E2E on a copy of your real database and the real lovepop.com (`tests/e2e-real`, about 100 requests to the site; never in CI), see [E2E on real data](#e2e-on-real-data) |
| `npm run db:generate` | `drizzle-kit generate` after a schema change |
| `npm run db:migrate` | Create / migrate the database file |
| `npm run db:backup [-- --keep <n>]` | Back up the app database, see [Backup and restore](#backup-and-restore) |
| `npm run db:rollback-rules [-- --db <file>] [--force]` | Undo migration 0001 (rule tables) before going back to a build without it, see [Database](#database) |
| `npm run db:check-migrations -- --db <copy of pdp-audit.db>` | Read-only pre-flight before releasing a build with a new migration, see [Database](#database) |
| `npm run rules:export [-- --out <file>] [--exported-at <YYYY-MM-DDTHH:MM:SS>]` | The rules of the app database as the interchange JSON, see [Rule file format](#rule-file-format) |
| `npm run odoo:ack-values -- --field <f> --value <v> [--note <t>]` or `-- --all-new` | Acknowledge new Odoo values, see [New Odoo values](#new-odoo-values) |
| `npm run db:migrate-python -- --from <audit.db> [--to <db>] [--dry-run] [--force] [--http-cache <dir> \| --no-http-cache]` | Copy the Python tool's database in (cutover), see [Cutover from the Python database](#cutover-from-the-python-database) |
| `npm run cli -- <command> [options]` | The command line (`scripts/cli.ts`), see [Command line](#command-line) |
| `npm run compare:python [-- --python <audit.db>] [--app <db>] [--details <n>]` | Parallel run: FAIL / MANUAL / NO_REFERENCE per collection in both databases, see `docs/parallel-run-log.md` |
| `npm run export:reviews [-- --since <date>] [--out <folder>]` | Rollback aid: reviews, Done and image feedback made in the app to CSV, see `docs/cutover-checklist.md` |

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
| `tests/unit/{image-check,image-check-extra}/**` | 09 |
| `tests/unit/packaging-extra/**` | 10 |

Every ported suite is required now. A ported assertion is never weakened to turn green; a deliberate difference from Python is recorded in `_deviations` of `tests/port-map.json` (see its `_rule`).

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

Upload flow (Sources page, `POST /api/sources/odoo/upload`, multipart field `file`):

| Step | Where | What happens |
|---|---|---|
| 1. Store | Route (`lib/jobs/odoo-upload.ts`) | Host/Origin guard, then `Content-Length` is required (411) and over 50 MB + 64 KB is refused before reading (413). Only `.xlsx` (not `~$` lock files), not empty (400). Saved as `<data dir>/odoo/uploads/<time>-<random>-<safe name>.xlsx` |
| 2. Guard | Route | `guardXlsxArchive` on the stored copy; a refused file is deleted and answered 400. Otherwise the `odoo-load` job is queued with the upload in its payload (202 `{job}`; 409 if the same upload is already queued) |
| 3. Validate and load | Worker (`worker/jobs/odoo-load.ts`, `lib/scan/odoo-imports.ts`) | Guard again, full validation, then a row in `odoo_imports` with status `valid` or `rejected` (a rejected one ends the job `failed` with the reasons), then the load into `odoo_products`. The row is written only after the verdict, so a worker that dies while validating leaves no `valid` row |
| 4. Crash marker | Worker (`lib/scan/odoo-load.ts`, `odoo-sources.ts`) | Before a load starts, `meta.odoo_loading` names the file; it is cleared when the load ends, even on an error. A marker still there at the next load means the worker died while loading that file (an archive that lies about its sizes passes the guard). That upload is then marked `rejected` (reason added to its warnings); a hand-dropped file is remembered in `meta.odoo_crashed` and refused until it changes or `odoo --force` is run. Nothing retries a crashing file in a loop |

Which file the other jobs (catalog, scan, season, `odoo`) use: the newer by file time (an upload's is the time it was stored) of the latest `valid` upload still on disk and the newest `.xlsx` dropped in `<data dir>/odoo/` (Python's folder); a tie goes to the upload, and a dropped file that crashed the worker loses to an upload. With neither, Odoo rows already in the database (migrated from Python) stay in use. A load is skipped when the file name and date are unchanged (`--force` reloads).

## Files copied from the Python tool

`docs/business-rules/**` are byte-identical copies of the Python tool's business-rule docs, pinned by sha256 in `tests/unit/rules/copied-files-sha256.json` (`.gitattributes` forces LF on them, on `rules/**` and on `lib/db/migrations/**`). The 9 rule and config YAML copies (`rules/*_prices.yaml`, `rules/naming_rules.yaml`, `rules/description_rules.yaml`, `config/*.yaml`) were removed at the cutover (2026-12-02, plan 261201-1055 phase 09): the rules live only in the app database. `tests/unit/rules/python-parsed-rules.json` stays as a fixed dump of how Python parsed them; `rule-files-load.test.ts` checks the compiled seed against it.

`AGENTS.md` and `.claude/` are git-ignored (generated agent instructions and local agent memory); do not commit them.

## Rules: database, seed and checks

What the app checks with (plan 261201-1055; business view: `docs/spec/06-mo-rong-quy-tac.md`):

| Part | Where | Owner |
|---|---|---|
| Product types (one unit per Odoo Product Configuration: price method and prices, name patterns, Cover/Inside, `audited`) and the 8 shared units (`thresholds`, `title-keywords`, `naming`, `spelling`, `recipients`, `odoo-columns`, `seasons`, `collection-children`) | Database tables `rule_product_types`, `rule_shared`; `meta.rules_version` | Since the cutover (2026-12-02) the database is the only source; until the edit screens exist a developer changes them on request |
| History | `rule_change_sets` (at, actor, source, reason, source ref) and `rule_changes` (unit, path, old → new, schema version of each side) | Written with every change; kept by database backups |
| Rule catalog (code, purpose, outcomes, code anchor, status of each rule) | `rules/catalog/*.yaml` | Developers, in the same commit as the checker code and `docs/spec` (`tests/unit/rules/spec-and-catalog-in-sync.test.ts`) |
| Seed of an empty database | `rules/rules-seed.json` (the rules exported at the cutover, scope full) | Fixed at the cutover; regenerate only on purpose (`npm run rules:export -- --out rules/rules-seed.json --exported-at <fixed time>` on a database that holds the rules you mean) |
| Skip list (configurations not audited) | derived from the product types with `audited: false` (`lib/rules/skip-configurations.ts`) | Follows the rules; no list in code |

Changing a rule before the edit screens exist: a developer writes one change set through `applyRuleChangeSet` (a clear `actor` and reason), then takes `npm run db:backup`. The history page shows it.

### The app seeds an empty database

Each process seeds its database before the first rules read (`lib/rules/app-rule-source.ts` → `lib/rules/import/ensure-rules-seeded.ts`): lazily in the web app and the CLI, at worker start, and in `npm run db:migrate`. Only **empty** rule tables are filled, from `rules/rules-seed.json`, as one change set with source `seed`; a database that holds rules is never touched. A new machine should **restore the latest backup** (rules and history) instead; the seed is only the default. A seed that cannot be used is recorded once per fingerprint (sha256 of the seed + `IMPORTER_VERSION`) in `meta.rules_import_error` and not retried until the fingerprint changes (a new build).

| Block | When | What Vi sees | What the developer does |
|---|---|---|---|
| `RULES_STALE` | the stored rules cannot be brought to this build's schema; the tables still hold them | checks (scan, check, season refresh) stop with a Vietnamese message, the rules in use stay readable, tell the developer or restore the latest backup | read the technical line under the message, fix the upgrade step or restore a backup |
| `RULES_EMPTY` | no rule in the tables and the seed could not fill them | every rules consumer stops (checks, Odoo load, season pages, holidays, catalog), same kind of message | restore the latest backup, or fix `rules/rules-seed.json` and ship a build |
| `RULE_SCHEMA_TOO_NEW` | the stored rules were written by a newer app | every rules consumer stops; message: install the newer build or restore a backup made by this build | install the newer build, or restore |

With `RULES_STALE` the Odoo load, the season pages, the holidays job and the catalog job keep the last good value of their own unit; each of them is blocked only by a blocking issue of its own unit (`UNITS_BY_JOB` in `lib/rules/standard/issue-severity.ts`). Which issue codes block: `ISSUE_SEVERITY` in the same file, `RULES_SOURCE_OF_TRUTH = 'app'` since the cutover (business wording: `docs/spec/06-mo-rong-quy-tac.md` section 8). `RULE_WITHOUT_DECISION` is a warning for entries changed in the app on or after `RULES_CUTOVER_DATE` (read from the history, `lib/rules/history/decisions-changed-since-cutover.ts`), info otherwise.

### Changing the shape of the rules

Every stored unit carries the schema version of its kind (`lib/rules/schema-upgrades/rule-schema-versions.ts`; kinds: `product-type` and the 8 shared units). To change a kind's shape:

1. Change the zod schema of the kind (`lib/rules/standard/schemas-*.ts`).
2. Bump `CURRENT_SCHEMA_VERSION[kind]`.
3. Append exactly one step `{ kind, from, to, upgrade }` to `RULE_UPGRADE_STEPS` in `lib/rules/schema-upgrades/rule-upgrade-steps.ts`. `upgrade` is pure (no I/O, never mutates its input).
4. Add a test for the step fed with a real payload of the old version (from `npm run rules:export`, or a copy of a real database).
5. Bump `IMPORTER_VERSION` (`lib/rules/import/importer-version.ts`) when the way the seed is read or written changes. A step always stays inside one kind: splitting or merging units means a new kind. `rules/rules-seed.json` keeps its own `schema_version` per unit: an older seed is upgraded by the same steps when it is read.
6. `npm test` (including `rule-files-load.test.ts`, the compiled seed against `python-parsed-rules.json`) and parity.
7. The first start of the new build on each machine writes one change set with source `upgrade`. Never edit or delete a released step. An older build that meets newer stored rules stops checking with `RULE_SCHEMA_TOO_NEW` (restore a backup made by that build, or update the app).

### Rule file format

The JSON written by `npm run rules:export [-- --out <file>] [--exported-at <YYYY-MM-DDTHH:MM:SS>]` (`lib/rules/rule-file/rule-file-format.ts`) is the one export/import format for rules: `format: "pdp-audit-rules"`, `format_version`, `scope`, `exported_at`, `rules_version`, then `units` (product types by slug, then the 8 shared units in their fixed order), each with `unit`, `kind`, `schema_version` and `value` (an item carries its `decision` when it has one), in a stable order: two exports of the same database with the same `--exported-at` are byte-identical. `scope: full` = all the rules (an import may remove a unit absent from the file); `scope: partial` = only the units in the file (never removes anything). The file's `rules_version` is for reference only. A newer `format_version` is refused. The catalog (code) and the history (database backups) are not part of it.

Today the file serves for backups and reading by hand; the reader (`lib/rules/rule-file/read-rule-file.ts`) checks a file and never writes the database. The import is a later plan: merge the file's units into the current model → validate the whole set → one change set with source `import`; it compares with the database `rules_version` read when the file was read, and a unit from the file replaces the stored unit whole (no field-level merge).

### New Odoo values

After each `odoo-load` job the values of 8 tracked fields (`product_configuration`, `recipient`, `occasion`, `license_name`, `shopify_status`, `sales_channels`, `category`, `product_type`; `lib/odoo-values/tracked-odoo-fields.ts`) are recorded in `odoo_known_values`. The first time (no `meta.odoo_values_baseline_at`) every value present is stored as acknowledged (`ack_source: baseline`) and nothing is reported. After that, a value never seen that the current rules do not name is `new`, and the job result carries the count and the first 50. Nothing is recorded while the rules are blocked; the next load with good rules catches up. "Not set" values (`''`, `Not Applicable`, `Not Set`, …) never count. New values never change a check result. The list (with the configurations that have no product type) is read by `lib/views/unknown-odoo-values-read-model.ts`, for the rules pages and the dashboard banner.

Acknowledge (developer; Vi on a page in a later plan): `npm run odoo:ack-values -- --field <field> --value <value> [--note <text>]`, or `-- --all-new [--note <text>]` (one UPDATE of the rows still `new`, `ack_source: developer`; exit 0 also when nothing was left).

## Environment

Copy `.env.example` to `.env.local` (git-ignored). Next.js reads it itself; the worker, the CLI, `db:migrate`, `db:backup` and `db:migrate-python` load it, then `.env`, via `process.loadEnvFile` (`loadLocalEnv` in `lib/db/paths.ts`). Variables already set in the shell win. `PDP_DATA_DIR` moves the database, uploads and backups (default `./data`, git-ignored). `PDP_TIMEZONE` (IANA name, e.g. `Asia/Ho_Chi_Minh`) sets the zone used for stored timestamps; default is the machine zone, like the Python tool.

| Variable | Status |
|---|---|
| `PDP_DATA_DIR`, `PDP_TIMEZONE` | Read today (`lib/db/paths.ts`, `lib/db/time.ts`). Empty = default |
| `PDP_AI_QUEUE_DIR` | Optional: the folder of the image-check batches, default `<project root>/ai-queue` (git-ignored; Claude Code's `/check-images` works in `ai-queue/`). Tests point it at a temp folder (`lib/image-check/queue-paths.ts`) |
| `PDP_IMAGE_HOSTS` | Optional: comma list of the hosts the image check may download pictures from (default `cdn.shopify.com`); only https is used (`lib/image-check/image-download-guard.ts`) |
| `LOVEPOP_BASE_URL` (default `https://www.lovepop.com`) | Storefront origin for `lib/fetch` (staging or a local fake); read in `lib/fetch/fetch-config.ts` |
| `CF_SECRET_HEADER_NAME`, `CF_SECRET_HEADER_VALUE` | Cloudflare bypass header issued by IT. Read by `PoliteClient` and sent only to the `LOVEPOP_BASE_URL` origin (https; plain http only to localhost). Either one empty = no header. Set but malformed (name not an HTTP token, value not printable ASCII / over 1024 characters) = `SecretHeaderConfigError` when the client is created, naming the variable and never echoing the value. Keep the value only in the git-ignored local env file; never commit or log it |
| `CONSTRUCTOR_KEY` | Optional override of the Constructor.io fallback key, used only when a page shows none (`lib/fetch/fetch-config.ts`; Python `CONSTRUCTOR_KEY`) |
| `CONSTRUCTOR_URL` | Optional: Constructor.io origin (default `https://ac.cnstrc.com`), e.g. a local stub to run a scan or the E2E specs without network. Read when `lib/fetch/fetch-config.ts` loads; the worker and the CLI load the local env files first (`lib/db/load-local-env-on-import.ts`). The Cloudflare secret header is never sent there |
| `PDP_BACKUP_KEEP` | Optional: how many backups of one kind to keep when a backup is written (default 10). Must be a whole number >= 1, else the backup fails (`lib/migrate/backup.ts`). `db:backup -- --keep <n>` overrides it for one run |
| `PDP_COLLECTION_CHILDREN_FILE` | Retired: the manual bubble lists are the rule unit `shared/collection-children` in the database. If still set, it only causes a warning (logged once at start by the web app and the worker, and a notice on the data status) and is otherwise ignored; remove it from the local env file (`lib/rules/retired-children-env.ts`) |
| `PDP_HOLIDAYS_OFFLINE` | Set to `1` to read only the built-in rule provider for the holiday calendar and skip Google, Hebcal and Nager.Date, so the `holidays` job runs with no network (`defaultProviders` in `lib/season/holiday-providers.ts`). Any other value means all four sources |
| `PDP_PORT`, `PDP_NO_BROWSER` | Launcher only (`scripts/start.ts`): port of the web app on 127.0.0.1 (default 3000; a value that is not a port from 1024 to 65535 is refused), and `1` = do not open the browser |
| `PDP_ODOO_XLSX` | Test only: path of the real Odoo export for `tests/unit/sources-extra/odoo-golden-parity.test.ts`. Default `../lovepop-pdp-audit/data/odoo/Product_product.template_2026-11-11.xlsx`; the test skips when the file or `large/odoo-parse.jsonl` is missing |
| `PARITY_PYTHON_DB` | Test only: golden `audit.db` snapshot for the DB-reader parity run, see below |
| `PDP_REQUIRE_LARGE` | Test only: `1` makes the golden-data suites fail instead of skipping when their data is missing (nightly CI), see [Nightly golden run](#nightly-golden-run) |

`.env.example` must stay free of real values; it is the only tracked env file. It lists every variable above except the retired `PDP_COLLECTION_CHILDREN_FILE`; `tests/unit/packaging-extra/env-example-lists-every-variable.test.ts` fails when the code reads one it does not list.

## Database

- Schema lives in `lib/db/schema/*.ts` (18 tables; the 5 of migration `0001_rules_tables` are `rule_product_types`, `rule_shared`, `rule_change_sets`, `rule_changes`, `odoo_known_values`). Change the schema, then `npm run db:generate` and commit the SQL in `lib/db/migrations/`.
- Pragmas on every connection: `journal_mode=WAL`, `busy_timeout=5000`, `foreign_keys=ON`, `synchronous=NORMAL`. WAL refuses to start on a network share; keep `PDP_DATA_DIR` on a local disk.
- One connection per process (`getDbHandle()` in `lib/db/client.ts`, cached on `globalThis` for HMR, opened lazily so `next build` never touches the file). Use Drizzle (`getDb()`); the raw handle (`getSqlite()`) is only for pragma, `VACUUM INTO` and the job claim.
- Web and worker starting together on a fresh file is safe: the WAL switch and the migration both retry on `SQLITE_BUSY` (covered by a test).
- Timestamps: one helper, `nowIso()` in `lib/db/time.ts`, identical to Python `db.now_iso()`: local naive time `YYYY-MM-DDTHH:MM:SS` (no `Z`, no fraction). Python compares these strings, so never write `toISOString()` to the database. Zone = machine zone or `PDP_TIMEZONE`; do not change it once data exists. The web app and the worker must run with the **same** `PDP_TIMEZONE`: the worker writes `jobs.started_at` and the web app reads it back, so a mismatch makes the elapsed time and time left of the job strip wrong. `GET /api/jobs` answers `server_now` in this same format so the browser never compares it with its own clock.
- Keys: `products` is keyed by `handle` (like Python); `sku` is an indexed, non-unique column with the real SKU (NULL if none), so two handles may share a SKU. `collection_products` is keyed by `(collection, handle)`. `check_results` is keyed by `(handle, check_item)` and `image_checks` by `handle`, exactly as Python (the handle survives SKU edits and duplicate SKUs). Only `reviews` (`product_key`) and `signoffs` (`sku`) use the product key `sku || handle` (Python `signoff.product_key`, an empty SKU counts as missing), derived in code.
- `products.price` / `compare_at_price` are always floats in Python (`19.0`); the fingerprint must format them as floats by field name. `odoo_products.data_types` records the Python type of every field as a path map (`int|float|str|bool|None`, keys like `retail_price` or `components[0].qty`, same as the fixtures' `python_types`) because JSON loses `19.0` vs `19`; phase 06 must derive it from Python's raw values before `JSON.parse` (see the comment in `lib/db/schema/odoo.ts`).
- Before applying a pending migration to a database that already has data, `runMigrations` copies it to `<data dir>/backups/pre-migrate-<time>-<pid>.db` (`VACUUM INTO`). Drizzle is forward-only. To restore: stop the web app and the worker, delete `<db>-wal` and `<db>-shm` next to the database (stale WAL frames would be replayed onto the restored file), then copy the backup over the database file.
- **`0000_init` is frozen** (from plan 261201-1055 on): schema changes are new numbered migrations only, and a numbered migration is never edited once committed. `runMigrations` compares the applied migrations with the bundled ones (hash and timestamp, in order) and refuses any mismatch with `IncompatibleSchemaError`, so every database that applied the draft of an edited migration would stop opening. Before releasing a build that adds a migration, run `npm run db:check-migrations -- --db <copy>` on a copy of each real database (the dev Mac, Vi's parallel-run database from the shared folder); make the copy with `npm run db:backup` **of the build installed on that machine** (the new build would apply the migration before copying; a raw file copy of a running app misses the WAL frames). Exit 0 OK, 1 MISMATCH (do not release this build to that machine).
- Going back to a build without migration 0001: stop the web app and the worker → `npm run db:rollback-rules` **with this build** (it backs up to `pre-rules-rollback-*`, drops the 5 tables of 0001, the rules meta keys and the 0001 row of `__drizzle_migrations`; refused while the web app answers or a worker holds its lock, and refused without `--force` when a change set came from elsewhere than the Python sync, a seed or a schema upgrade; since the cutover the database is the only copy of the rules, so it is refused unless `--force` **and** `--export <file>` names an `npm run rules:export` file of the current rules version, i.e. nothing changed since that export) → `git revert`. A later build re-applies 0001 as empty tables and seeds the rules again; the history is lost (the backup keeps it). `pre-rules-rollback-*` backups are pruned like `db:backup` ones (only the newest `PDP_BACKUP_KEEP` of that prefix stay, default 10, each time one is written); `pre-migrate-*` backups are never pruned automatically. Only lock/busy errors are retried during migration (5 attempts, 150 ms x attempt back-off); every other migration error is thrown, and its message ends with the driver's cause (Drizzle alone says only "Failed to run the query '...'"). Both branches, and the "accepted because a concurrent starter completed it" one, have deterministic tests (`tests/unit/packaging-extra/migrate-failure-and-race.test.ts`).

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
The Odoo upload is multipart, not JSON: it requires `Content-Length` (411) and allows 50 MB (413), see [Odoo export: worker only](#odoo-export-worker-only). Every route under `app/api` runs the same guard (`rejectCrossSite`, directly or through `handle()` in `lib/views/api-boundary.ts`).

## Worker

- `worker/claim.ts`: one atomic `UPDATE ... RETURNING` claims the oldest queued job, and only when no job is running.
- Singleton: `start()` takes a lock row in `meta` (`worker_lock`: pid + heartbeat). A second worker is refused (`Another worker is already running (pid N, last heartbeat ...)`, exit code 1); the message also says how to clear a lock left by a crash (wait for the 10 minute expiry, or run `npm run worker:unlock`).
- `npm run worker:unlock` clears a stale lock without any SQLite client (Windows ships none). It removes the lock when its pid is dead or its heartbeat is older than 30 s (three missed beats: no worker is holding it, e.g. a pid recycled after a reboot), and refuses (exit 1) while the holder is alive and beat in the last 30 s, i.e. a worker really runs; `-- --force` removes it anyway. The web app never takes this lock, so it can stay open. Without the command, a lock whose pid is dead is taken over at once at the next start, and a live pid with a heartbeat older than 10 minutes counts as a recycled pid.
- Recovery happens once, at startup, after the lock is held: every job still `running` belonged to a dead worker and is failed (`worker restarted`). The poll loop never recovers anything, so a live job with a starved heartbeat timer is never failed.
- Heartbeat every 10 s while a handler runs; `progress()` also writes `heartbeat_at`. If a heartbeat or progress update touches 0 rows (job failed externally), or the heartbeat fails 3 times in a row, the handler's `AbortSignal` fires (a single transient `SQLITE_BUSY` is logged and retried), `progress()` throws, and a result that cannot be saved is logged ("no longer running"), not dropped silently.
- Stop signals: SIGINT, SIGTERM, SIGHUP and (Windows) SIGBREAK mark the running job `failed` ("stopped"), fire the handler's `AbortSignal`, release the lock and close the DB. A second signal exits immediately. The launcher asks for the same stop with an IPC message (`{type:'shutdown'}`, `worker/shutdown-message.ts`; logged "shutdown requested by the launcher, stopping"); the message never counts as a second signal, so a Windows Ctrl+C that reaches the worker both ways stops it once.
- Job list API: `GET /api/jobs?status=<list>&limit=N` (1 to 200, default 50) answers `{jobs, server_now}`, newest first. `status` is one job status or a comma list (`running,queued`, which the job strip polls); an unknown value is a 400. `POST /api/jobs/:id/cancel` cancels a waiting job, or a running `catalog`/`scan`/`check`/`season`/`image-prepare` job (it stops at its next progress report): 200 `{job}`, 404 unknown id, 409 finished or not cancellable. Other running jobs end by finishing or failing (see `docs/decisions/job-cancel.md`).
- Scan progress: `scanCollection` takes an optional `onItem(detail, total)`; the scan handler (`worker/jobs/scan.ts`) calls `progress(done, total, JSON)` per PDP, so `jobs.progress_message` of a running **scan** is JSON `{v:1, handle, sku?, title?, source: cache|network, outcome: ok|html_error|flash_sale, done, errors, flash_sale, not_in_odoo}` (no migration: the column is plain text). Other job types keep plain strings; `lib/jobs/scan-progress-detail.ts` parses (and validates) the JSON, anything else is plain text. Text messages written after the first PDP ("Running checks ...") repeat the PDP count instead of resetting the bar.
- Add a job type: extend `JOB_TYPES` and register a handler in `worker/handler-registry.ts`.

## Command line

`npm run cli -- <command> [options]` (same as `npx tsx scripts/cli.ts`; Python `audit/cli.py`). It loads the local env files, opens the same database as the web app and puts the work on the same job queue. With no command, `--help` or `-h` it prints the list below and exits 0; an unknown command prints it and exits 1.

```bash
# holiday-cards stands for any collection handle; scan and check need an Odoo export loaded first
npm run cli -- status                                   # data freshness and scanned collections (reads only)
npm run cli -- collections                              # refresh the collection list and home-page links
npm run cli -- refresh-catalog -v                       # collection list + catalog index (all products, JSON only)
npm run cli -- odoo                                     # load the current Odoo export, show counts
npm run cli -- check -c holiday-cards --only price      # re-run the checks, no fetching
npm run cli -- export -c holiday-cards -o out.xlsx      # Excel of one collection (no -c: all scanned collections)
```

| Command | Options |
|---|---|
| `odoo` | `--force`: reload even if the file is unchanged, and retry a file that crashed the worker |
| `collections`, `holidays`, `check-access` | none |
| `refresh-catalog` | `-v` |
| `status` | none |
| `export` | `-c <collection>`, `-o <file>` (default `pdp-audit-<collection>.xlsx` or `pdp-audit-all.xlsx`) |
| `scan` | `-c <collection>`, `--no-pdp`, `--only price\|name\|desc`, `--all`, `-v` |
| `check` | `-c <collection>`, `--only price\|name\|desc`, `--all` (needs a scanned collection) |
| `season` | `-o <occasion or slug>`, `-v` |
| `image-status` | `-c <collection>`, `--no-bubbles` (reads only) |
| `image-batch` | `-c <collection>`, `--limit N`, `--handle H` (repeatable), `--handles-file F`, `--recheck`, `--no-sentiment` or `--only-sentiment`, `--width N` (default 600), `--bubbles`, `-v` |
| `image-import` | `<results file or batch folder inside ai-queue/>`; all files or none. The image check end to end: `docs/image-check/README.md` |

`-c` takes a handle or a full `/collections/<handle>` URL. Exit codes: 0 ok, 1 failed, 2 Odoo or rule-file problem.

Every command except `status`, `export` and `image-status` is a job. If a worker is running (its lock heartbeat is under 3 minutes old) the CLI queues the job and waits for it ("Job #N queued; waiting for the worker ..."). Otherwise the CLI takes the worker lock itself, fails any job a dead worker left `running`, and runs the queue in its own process until its job ends; a live worker and the CLI never run jobs at the same time. With `-v` a scan prints `  [done/total] handle` per product (made from the JSON progress message, `verboseProgressLine` in `lib/jobs/cli-runner.ts`); other jobs print their plain message. Ctrl+C stops the in-process job (it ends `failed`, "stopped"). A job refused because a rule file is invalid prints the file errors and exits 2. `check-access` sends one request to lovepop.com, so it needs network.

## Cutover from the Python database

`npm run db:migrate-python -- --from <audit.db> [--to <db>] [--dry-run] [--force] [--http-cache <dir> | --no-http-cache]` copies the Python tool's `audit.db` into the app database in one transaction. The source is read through a private temporary copy of `audit.db` and its `-wal` (`lib/migrate/python-db-private-copy.ts`): even a read-only SQLite open of a WAL database creates `audit.db-wal` / `audit.db-shm` next to it, and `immutable=1` would miss rows still in the `-wal`, so no file in the Python folder is created or changed. The copy is retaken when the Python files change while they are copied (a scan running), and deleted at the end. Running it twice changes nothing the second time. `--to` defaults to `<data dir>/pdp-audit.db`.

| Case | Result |
|---|---|
| Target is new or holds only data the migration itself copied | Migrates; exit 0 |
| Target holds data the new app wrote (any `jobs` row; a review Python lacks, that is newer, or flagged "rule wrong"; a Done Python lacks or that is newer) | Refused: lists that data, changes nothing, exit 2. `--force` migrates anyway (see below) |
| `--dry-run` | Does the whole copy, prints the report, rolls it back; writes no backup. Lists app-written data instead of refusing. An existing target must already be migrated (`npm run db:migrate`); a missing one is simulated in memory |
| Write into an existing target that has data | Backup first: `<target folder>/backups/pre-python-migration-<time>.db`. Restore it to undo, see [Backup and restore](#backup-and-restore) |
| `--force` | Migrates over app-written data; reviews and Done keep the target row unless the Python row is strictly newer. The backup above is still taken |

The Python HTTP cache (`<folder of --from>/cache/http`) is copied to `<data dir>/cache/http`; `--http-cache <dir>` picks another source folder, `--no-http-cache` skips it. Exit 1: failed (nothing written) or the 20-review sample did not match; exit 2: bad usage or refused. A target written by a different build of the app is never overwritten (exit 1, keep the file, migrate into a new one with `--to`). Why a rerun is guarded: `docs/decisions/python-deviations.md` entry 2.

## Backup and restore

`npm run db:backup [-- --keep <n>]` writes `<data dir>/backups/audit-YYYYMMDD-HHmmss.db` (local time; `-2`, `-3` ... when two land in the same second):

1. `VACUUM INTO` a new file, a consistent snapshot even while the web app and the worker are writing.
2. `PRAGMA integrity_check` on the copy. If it is not `ok` the copy is deleted and the command exits 1.
3. Prune: only the newest N `audit-*` files stay (N = `--keep`, else `PDP_BACKUP_KEEP`, else 10; must be a whole number >= 1). Removed files are listed.

The Settings page ("Sao lưu") does the same through `POST /api/backup` and answers `{ok, file, bytes, integrity, removed}`.

Other backups are taken by the app itself and are not pruned by `db:backup`: `pre-migrate-<time>-<pid>.db` (before a schema migration on a database with data) and `pre-python-migration-<time>.db` (before the cutover copy).

Restore (there is no restore command): stop the web app and the worker, delete `<db>-wal` and `<db>-shm` next to `pdp-audit.db` (stale WAL frames would be replayed onto the restored file), then copy the chosen backup over `pdp-audit.db` and start again.

## Holiday calendar

The dashboard and `/season` only read the cached calendar. When it is stale (never fetched, 7 or more days old by `calendar_max_age_days` of the rule unit `shared/seasons`, or a needed year missing) they show "Lịch lễ cũ" with a button that queues the `holidays` job; the worker then asks Google, Hebcal, Nager.Date and the built-in rules for last, this and next year. A source that fails keeps its cached dates and is listed in the job result. `npm run cli -- holidays` does the same from the terminal; `PDP_HOLIDAYS_OFFLINE=1` limits it to the built-in rules. Why a page render never fetches: `docs/decisions/python-deviations.md` entry 1.

## better-sqlite3

Pinned to an exact version (`13.2.0`). Since v13 the npm package ships prebuilt N-API binaries (including `win32-x64`) and has no install script, so no download or compile is needed.

Catch: `npm ci` still runs `node-gyp rebuild` for it (npm ignores `gypfile: false` for lockfile installs), which needs a C++ toolchain on Windows. `.npmrc` therefore sets `ignore-scripts=true`; no dependency needs an install script. Verified on a clean `npm ci`: no `node_modules/better-sqlite3/build` folder appears and all checks pass. If a dependency ever needs a postinstall step, run it explicitly (e.g. `npx playwright install`).

If a future bump breaks the prebuilds, fall back to `node:sqlite` (built into Node 24) or Drizzle's libsql driver.

## ESLint peers

`eslint-config-next` 16 pulls `eslint-plugin-import`, `eslint-plugin-jsx-a11y` and `eslint-plugin-react`, whose newest releases still declare `eslint` up to 9 as peer, while this repo runs ESLint 10 (lint is green with it). ESLint 9 is end of life (npm marks it deprecated), so instead of downgrading, `package.json` `overrides` points those three plugins' `eslint` peer at the root version (`"eslint": "$eslint"`). Result: `npm ls --all` reports no invalid dependency (CI checks it after `npm ci`), and a clean `npm ci` prints no peer warning. Drop the overrides once the plugins declare ESLint 10.

## Launcher: Start PDP Audit.bat and npm run start:all

`Start PDP Audit.bat` (double-click, Windows) checks Node 24, runs `setup.bat` on the first start (no `node_modules\tsx` yet), then runs `node --import tsx scripts\start.ts`. `setup.bat` (first time, and after every update of the app) runs `npm ci`, `npm run db:migrate` and `npm run build`; it needs internet (packages, Google Fonts at build time) but no compiler (`.npmrc` `ignore-scripts=true`, better-sqlite3 ships its prebuilt binary). Both `.bat` files use `cd /d "%~dp0"` and quote every path, so a folder with spaces works; `.gitattributes` keeps them CRLF.

`scripts/start.ts` (`npm run start:all`, same on every OS):

1. Changes to the project folder (so the local env files, `rules/`, `config/`, `assets/spelling` and `data/` resolve from any cwd) and loads the local env files.
2. If `http://127.0.0.1:<PDP_PORT>/api/health` already answers, says so, opens the browser and exits 0 (a second double-click just brings the app back).
3. Opens the database once, which applies pending migrations (with the pre-migrate backup); an error stops here with the driver's cause.
4. Runs `next build` when there is no `.next/BUILD_ID` (first start) or `-- --build` is given.
5. Starts two children with node itself (no shell, no npx): `next start --hostname 127.0.0.1 --port <PDP_PORT>` and `worker/main.ts` through tsx, both with the project folder as cwd. Every output line is prefixed `web   |` or `worker|`.
6. Waits for `/api/health` (up to 60 s), prints the start time, opens the browser (`open` / `cmd /c start "" <url>` / `xdg-open`) unless `PDP_NO_BROWSER=1` or `--no-browser`.
7. Stops both together: when one child exits the other is stopped and the launcher exits with the dead child's code; Ctrl+C, SIGTERM, SIGHUP (console/terminal closed) and SIGBREAK (Ctrl+Break) stop both with exit code 0. A child still running 10 s later is killed; a second Ctrl+C kills at once. If the launcher itself is killed hard (SIGKILL, or Task Manager ending its `node` process), it cannot stop anything and the web app and the worker keep running (its `exit` hook does not run): on Windows close the window, which stops them; on macOS/Linux they run detached, so stop them by hand (`pkill -f worker/main.ts`, `pkill -f 'next start'`). Until then the next start says "already running". Closing the window or Ctrl+C is the normal way to stop.

Signals: the worker exits at once on a second stop signal (before it releases its singleton lock), so no child may get two, and on Windows `kill()` is TerminateProcess (no cleanup at all). So the launcher never stops the worker with a signal: it spawns it with an IPC channel and sends `{type:'shutdown'}`, on every OS and for every reason (Ctrl+C, console closed, the web app died); the worker takes its SIGINT path (job `stopped`, lock released, exit 0). Only a worker still running 10 s later is killed (or at once on a second Ctrl+C), and a closed IPC channel falls back to one SIGTERM. The web app: on macOS/Linux the children run in their own process group (`detached`), so a terminal Ctrl+C reaches only the launcher, which sends it exactly one SIGTERM; on Windows, Ctrl+C, Ctrl+Break and closing the console reach every process on that console, so the launcher only waits, and terminates the web app itself only when the worker died. A worker killed anyway leaves its lock with a dead pid, which the next start takes over at once (and fails the job it left `running`). The supervisor's ordering is tested with fake children (`tests/unit/packaging-extra/start-supervisor.test.ts`); the IPC stop with the real worker when the web app dies in `tests/unit/packaging-extra/start-worker-graceful-stop.test.ts`.

### Launcher run on macOS (2026-12-01)

macOS 14.4 (Darwin 23.4), Node 24.14.1, existing production build, data dir = a migrated copy of the golden `audit.db` in a folder with spaces (`.../p10/smoke data dir`), launcher started from another cwd (the scratch folder) with `PDP_PORT=3123 PDP_NO_BROWSER=1`:

| Step | Result |
|---|---|
| Start to `/api/health` ok | 1.8 s (second start 1.4 s); `next start` itself "Ready in 155 ms" |
| Same after a fresh `npm run build` | 1.0 s; `/icon.svg` served (`image/svg+xml`) and linked from every page (`<link rel="icon" href="/icon.svg?...">`) |
| Clean `npm ci` (separate folder, same lockfile) | about 2 min with a warm npm cache, exit 0, deprecation notices only, no peer warning; `npm ls --all` exit 0 |
| Worker claims a queued `noop` job | done after ~1.0 s (poll 2 s) |
| `check` job on `holiday-card-packs` through `POST /api/jobs` | done in 2 s, 63 products; reads `assets/spelling`, `rules/`, `config/` from the project folder although the launcher was started elsewhere; `/api/rules` lists the rule files |
| SIGINT to the launcher | both children stopped in 0.2 s; worker logged "SIGTERM received, stopping" then "stopped"; `meta.worker_lock` removed; launcher exit 0. Rerun after the IPC stop (reviewer W3): worker logged "shutdown requested by the launcher, stopping" then "stopped"; lock removed; exit 0 |
| Web app killed with SIGKILL (after the IPC stop) | launcher: "web was killed (SIGKILL): stopping"; worker logged "shutdown requested by the launcher" then "stopped"; lock removed; launcher exit 1 |
| Second launcher while the first runs | "already running", exit 0, nothing started |
| Worker killed with SIGKILL | launcher stopped the web app, exit code 1 |

### Packaging: run from another folder

Not a standalone build: `next start` and the worker read `rules/**`, `config/**` and `assets/spelling/**` from the project folder (`getProjectRoot()` = cwd), so no `outputFileTracingIncludes` is needed and `next.config.ts` is unchanged. Starting `next start` by hand from another folder is not supported (the files would be looked up in that folder); the launcher and every npm script run from the project folder. Verified in the run above: launcher started from another cwd, check job with spelling + rules green.

## E2E

`npm run test:e2e` (= `playwright test`, specs in `tests/e2e`) drives the real app in Chromium through the daily flows, the API host guard and axe checks on three pages. It runs fully offline: no request reaches lovepop.com, Constructor.io, the Shopify CDN or Google. Nothing touches your own `data/`. What "no request" means is defined under [What "no request" means](#what-no-request-means).

```
E2E_PYTHON_DB=<path to audit-golden-snapshot.db> npx playwright test
```

| Variable | Meaning |
|---|---|
| `E2E_PYTHON_DB` | Required. The golden Python `audit.db` snapshot (`source.audit_db` of `tests/fixtures/golden/MANIFEST.json`); its sha256 is checked, a different file is refused because the specs rely on its data. It is only read: the run copies it and migrates the copy with the cutover script. `PARITY_PYTHON_DB` is accepted when `E2E_PYTHON_DB` is not set (the nightly job sets only that one) |
| `E2E_SKIP_BUILD=1` | Reuse the current `.next` build instead of running `next build` (a build needs network for `next/font`) |
| `E2E_KEEP_RUN_DIR=1` | Keep the temp run folder (`pdp-e2e-*` in the OS temp dir: database copy, `next-build.log`, `next-start.log`, `worker.log`, `stub-requests.jsonl`, `stub-summary.json`); otherwise it is deleted at the end |

Needs `openssl` on PATH (the https CDN stub gets a throw-away self-signed certificate; Git for Windows ships one) and the Playwright browser once: `npx playwright install chromium`.

How it stays offline (`tests/e2e/support/`): `global-setup.ts` makes a temp folder with the migrated database copy, starts a local stub server (`network-stub-server.ts`: one http port answering as the storefront and Constructor.io, one https port as the Shopify CDN, fixtures in `tests/e2e/fixtures`), builds the app, then starts `next start` and the worker on a free port of 127.0.0.1 (never a server you already run) with `LOVEPOP_BASE_URL` / `CONSTRUCTOR_URL` pointed at the stub. Both processes preload `egress-guard.mjs`, which refuses every TCP connection to a non-local host and logs it; a refused connection or a request to a path the stub does not know fails the test that caused it. A spec can switch the storefront to HTTP 429 (`stub-control.ts`). One Playwright worker, files in order: all specs share one app and one database.

CI does not run it on every push (its setup needs the golden database): the nightly job does, see below.

### What "no request" means

- **Server side**: 0 egress. The egress guard refused no connection (no `egress-blocked.log`), and 0 requests reached `lovepop.com`; every storefront and Constructor.io call goes to the local stub.
- **Browser side**: the product pictures (`<img>` pointing at `cdn.shopify.com`) and Google Fonts are requested by the pages, but the test's browser route aborts them (`tolerated` in `tests/e2e/support/e2e-test.ts`) before any network I/O, so nothing leaves the machine. Measured on 2026-12-01 (identical in two runs): 438 aborted `cdn.shopify.com` requests per run, all tolerated, none failed a test. Seeing that count in `stub-summary.json` is not a leak; a request to any other outside host fails the test.

### E2E on real data

`npm run test:e2e:real` (= `playwright test --config playwright.real.config.ts`, specs in `tests/e2e-real`) re-tests the important flows on what you really have: a **copy** of your live database (`data/pdp-audit.db`) and the real lovepop.com, limited to one or two small collections. Run it by hand before a cutover or a big rules change. It talks to the real site, so **never run it in CI**.

```
E2E_REAL_SOURCE_DB=<path to the data\pdp-audit.db you use> npm run test:e2e:real
```

What it does, in file order, on one shared copy: the dashboard equals its read model; a real scan of the target collections, with invariants on what the scan left (every member has a fresh result, the page equals the read model); a review, a bulk review, Done and "Hoàn tác Done"; the Excel export equals the page; a rule change that flips a real product to FAIL, a check, and the History undo that brings it back; and last, an upload of your newest real Odoo export (it replaces every Odoo product of the copy, which is why it runs last). The rule spec needs a scanned product, so it depends on the scan specs of the same run (it skips with the reason when it finds none).

| Variable | Meaning |
|---|---|
| `E2E_REAL_SOURCE_DB` | The live database to copy. Needed from a git worktree (it holds no live data: its `data/` is missing or empty); otherwise `PDP_DATA_DIR` of `.env.local`, else `./data/pdp-audit.db` (a `PDP_DATA_DIR` set in your shell is ignored). Only read |
| `E2E_REAL_COLLECTIONS` | Comma list of collection handles to scan, instead of the automatic choice. The automatic choice takes the on-site collections with the smallest stored size, asks the site once for each one's real size (`products.json`; stored sizes are often stale) and keeps the first two with 3 up to `E2E_REAL_MAX_PRODUCTS` products. A named collection that the site lists with more than 80 products is refused before any scan |
| `E2E_REAL_MAX_PRODUCTS` | Largest collection the automatic choice accepts (default 12, from 3 to 80). A scan that turns out to read more than 80 product pages is cancelled (the grid can list far more than the Shopify list the size probe sees) and the run waits until the worker has stopped |
| `E2E_REAL_STRICT` | `1`: a block by lovepop.com fails instead of skipping: the setup stops when the preflight or the size probe meets one, and a scan that meets one fails its spec. The "recent 429" refusal is not applied. Default: the `@network` specs are skipped with the reason |
| `E2E_REAL_ODOO_XLSX` | The Odoo export the last spec uploads. Default: the newest file of `<live data>/odoo/uploads`. A copy is uploaded, the original is never touched. None found: the spec skips |
| `E2E_REAL_ALLOWED_HOSTS` | Extra hosts the run may reach, besides this machine, `www.lovepop.com`, `lovepop.com`, `ac.cnstrc.com` and `cdn.shopify.com` |
| `E2E_REAL_PREFLIGHT_URL` | Manual tests of the block handling only: a URL on this machine (`localhost`, `127.x.x.x`, `[::1]`) that answers 429 instead of the storefront. Any other host is refused |
| `E2E_SKIP_BUILD=1` | Reuse the existing `.next-e2e-real` build (the first run needs a build, which needs network for `next/font`) |
| `E2E_KEEP_RUN_DIR=1` | Keep the run folder `pdp-e2e-real-*` of the OS temp dir (`data/` with the database copy, `next-build.log`, `next-start.log`, `worker.log`; `egress-blocked.log` and `storefront-blocked.json` appear only when a connection was refused or the site blocked the run) |
| `PDP_NEXT_DIST_DIR` | Build folder of the app (default `.next`). The run sets `.next-e2e-real`, so it never overwrites the `.next` that your running app serves |

Safety, all checked before anything starts (`tests/e2e-real/support/live-data-safety-guard.ts`): the run folder must be under the OS temp folder and must not overlap your data folder. The run refuses to start while your app runs a `catalog`, `scan`, `check`, `season`, `members` or `holidays` job (two tools must not scan the site at once) and, without `E2E_REAL_STRICT=1`, when `data/logs/rate_limits.log` shows an HTTP 429 in the last 15 minutes. Before anything reaches the site, a canary process with the exact environment of the app tries to connect to a host nobody may reach and must be refused by the egress guard; if it is not, the run stops (an empty guard log would otherwise prove nothing). Then one read-only GET of a collection page (same User-Agent and Cloudflare header as the app, never retried) tells whether the site answers with a 2xx or blocks (HTTP 429/403, a Cloudflare challenge, a redirect). The size probe of the automatic choice reads the same signs, at the app's pace for `.json` lists (1.5 s), and sends nothing more after the first one. A block marks every `@network` spec for skipping (a failed setup in strict mode). A scan that ends `Hoàn tất` but could not read the product pages (a read error naming HTTP 403/429, or errors on half of the products) counts as a block too, since only HTTP 429 fails a job by itself. The copy is a `VACUUM INTO` snapshot of the live file taken on a read-only connection, with its queued and running jobs cancelled and its worker lock cleared. The app and the worker start on a free port of 127.0.0.1, never on 3000, and both preload an egress guard that refuses every connection to a host outside the list above (any port of this machine is allowed); a refused connection fails the test that caused it. The `next build` step is the one process without the guard. The browser may reach this machine, lovepop.com, the Shopify CDN and Google Fonts only. The run pins `PDP_DATA_DIR` and `PDP_AI_QUEUE_DIR` to the copy for the spec processes as well, so nothing in them can fall back to `./data`.

Load on lovepop.com, at the app's own pace (2 requests a second): one preflight, one `products.json` per candidate collection (a dozen at most), then per scanned collection one grid read, one `products.json` and one request per product page. Measured on 2026-12-03 with the automatic choice (collections of 64 and 3 products): about 100 requests and 2 minutes for the scan specs, 2.6 minutes for the whole suite without the build. On an HTTP 429 the app waits and retries once, then gives up: the spec is skipped (failed in strict mode) and no later spec talks to the site.

Where the sensitive data is: the copy holds Odoo prices and internal data. It lives only in `pdp-e2e-real-*` under the OS temp folder, deleted at the end of the run (also when the setup fails) unless `E2E_KEEP_RUN_DIR=1`. The reports (`playwright-report-real/`, `test-results-real/`, which also holds the copy of the Odoo export) are git-ignored; delete them when you are done. The Cloudflare header is taken from your shell (`CF_SECRET_HEADER_NAME` / `CF_SECRET_HEADER_VALUE`), else from `.env.local`; it is checked with the app's own rules (a malformed value stops the run with a message that names only the setting), sent over https only (plain http only to this machine) and never printed: the preflight and the size probe report a failure code, never the text of the client's error.

## Measurements in a real browser

2026-12-01, production build (`npm run build`, `npm start`) on a copy of the golden `audit.db` migrated with `db:migrate-python`, Chromium from the Playwright cache.

| Check | Result |
|---|---|
| Lighthouse 13.6.0, accessibility only: Dashboard `/` | 100 |
| Lighthouse 13.6.0, accessibility only: collection detail (`christmas-cards-for-friends`, 758 products) | 100 |
| Filter: "Chỉ sản phẩm có vấn đề" checkbox | 106 to 120 ms (3 samples) |
| Filter: "Kết quả" select | 98 to 137 ms (3 samples) |
| Filter: typed search | 319 to 382 ms (7 samples), of which 250 ms is the intended debounce (`searchDebounceMs` in `components/data-table/filter-bar.tsx`) |

Filter times run from the input event to the result count changing (`performance.now()` plus `requestAnimationFrame`, in the page), on the 758-product collection: no collection has 480 to 520 products, and this is the nearest one above 500 (the largest, `holiday-cards`, has 1240). The 200 ms target is measured **after the debounce**: typed search spends 69 to 132 ms on the work itself. Lower `searchDebounceMs` if the wait itself should shrink, then measure again. The "Nhóm check" select was not timed: it does not change the 758 count.

## Nightly golden run

`.github/workflows/nightly.yml` (02:00 Viet Nam time, or by hand) runs every suite (`npm run test:ported`) with the golden data restored and `PDP_REQUIRE_LARGE=1`, so a missing input fails `tests/unit/packaging-extra/nightly-golden-inputs-required.test.ts` (it lists what is missing) instead of letting the golden suites skip. After the suites it runs the [E2E](#e2e) (`PARITY_PYTHON_DB` points at the restored snapshot) and keeps the parity and Playwright reports of a failed run for one day only (they hold golden product and Odoo data). Set up once:

1. On a machine that has the data: `tar -czf golden.tar.gz -C <folder> large audit-golden-pristine.db odoo-export.xlsx`, where `large/` is `tests/fixtures/golden/large/`, `audit-golden-pristine.db` the snapshot `large/MANIFEST.json` names, and `odoo-export.xlsx` the Odoo export of `PDP_ODOO_XLSX`. Then `shasum -a 256 golden.tar.gz`.
2. Upload the archive to private storage that gives a download URL (it holds Odoo data: never a public place).
3. GitHub repo settings: secret `GOLDEN_LARGE_URL` = that URL, variable `GOLDEN_LARGE_SHA256` = the hash. The job checks the hash, then keeps the files in the Actions cache (key = the hash), so the download happens once per archive.

Without the secret or the variable the job fails at the download step. Not yet run: there is no GitHub remote yet.

## Windows: still to verify (needs a Windows machine)

Status: **not yet run.** There is no Windows machine or GitHub remote yet. The CI workflow (`.github/workflows/ci.yml`) already runs the install, test and build checks on `windows-latest`; it gives that part of the result as soon as the repo is pushed. What only a real Windows desktop can show (Vi's machine, or any Windows 10/11 with Node 24 and no Visual Studio / Python):

1. Clean install: copy the folder to a path with spaces (e.g. `C:\Users\Vi\Lovepop audit\pdp-audit-web`), double-click `setup.bat`: it ends with "Setup done.", no node-gyp / compiler step, `node_modules\better-sqlite3\build` does not exist. Run it a second time: same result (migrate is idempotent).
2. Double-click `Start PDP Audit.bat`: the browser opens `http://127.0.0.1:3000` in under 60 s (a later start in a few seconds); the window shows `web   |` and `worker|` lines.
3. Queue anything (e.g. a rescan or the holiday calendar from the dashboard): the worker picks it up.
4. Ctrl+C in the window: both stop ("SIGINT received" or "shutdown requested by the launcher" in the worker, once); cmd may ask "Terminate batch job (Y/N)?" (either answer is fine). Then `npm run worker:unlock` says "No worker lock is set".
   Also: end the web app alone (Task Manager, the `node` process whose command line has `next start`): the worker logs "shutdown requested by the launcher", the launcher stops, and `npm run worker:unlock` says "No worker lock is set".
5. Start again, close the window with the X (SIGHUP); start again, press Ctrl+Break (SIGBREAK). After each, `npm run worker:unlock` should say "No worker lock is set" (if it removes a lock, the console close killed the worker before its cleanup: write it down; the next start would take the lock over anyway).
6. Double-click `Start PDP Audit.bat` twice: the second window says "already running" and opens the browser.
7. The favicon (red square with a white tick) shows in the browser tab.
8. `npm run cli -- check-access` (needs network): the PowerShell / `Invoke-WebRequest` side of check-access (phase 10 follow-up).

Record the date, Windows version, Node version and each result here.

Developer checks on the same machine (PowerShell, Node 24 installed), what CI runs on `windows-latest`:

```powershell
git clone <repo> pdp-audit-web; cd pdp-audit-web
npm ci                                        # must finish without compiling (no node-gyp, no Python / Visual Studio)
Test-Path node_modules\better-sqlite3\build   # expect False
npm run db:migrate                            # opens the DB in WAL mode
npm test                                      # WAL + 100-round claim race + real worker process (claim noop; on Windows SIGINT just ends it)
npm run lint; npm run typecheck
npm run build                                 # needs network (Google Fonts at build time)
```

Optional manual worker check (`npm test` already covers the claim path with a real worker process; `npm run cli -- status` reads the database without a job):

```powershell
$env:PDP_DATA_DIR = "$env:TEMP\pdp-smoke"
npm run worker        # expect "[worker ...] starting, database ...\pdp-smoke\pdp-audit.db"; Ctrl+C should log "stopping", then "stopped"
```
