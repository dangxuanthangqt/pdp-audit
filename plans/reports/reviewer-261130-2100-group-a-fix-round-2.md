# Re-review: Group A fix round 2, diff `20aae6b..HEAD`

Verdict: **APPROVE WITH ONE SMALL FIX** · Score **9.3/10** (auto-approve needs >= 9.5 and 0 critical: not reached, because of M1) · Status: DONE_WITH_CONCERNS

## Scope
- `pdp-audit-web`, 6 commits 9b42b41, 05bf761, 284b5a1, d8a067f, 2e7cb28, d375e45; 17 files, +475/-60. Read in full: `lib/db/migrate.ts`, `worker/index.ts`, `lib/db/worker-lock.ts`, schema diffs (`results.ts`, `catalog.ts`, `odoo.ts`), `0000_init.sql`, `_journal.json`, new tests (`migrate-compat`, `schema-keys`, `py-types`, `heartbeat`, `worker-lock`), `docs/dev-setup.md`. Python reference: `audit/db.py:71-106`, `signoff.py:27`, `checks/runner.py:63-158`.
- Ran: `npm test` 65/65 green, 3 consecutive runs; `tsc --noEmit` 0 errors; `eslint .` 0 findings; `drizzle-kit generate` against a scratch copy: "No schema changes" (snapshot/SQL/schema agree); 25 rounds x 6 processes opening one fresh DB at once: 0 failures; scratch tests (outside the repo, repo left clean) for: DB with 1 applied vs 3 bundled, hand-made column without journal row, bundled shorter than applied, empty `__drizzle_migrations` with tables present, Drizzle busy `cause` chain, CRLF checkout of the migrations.
- NOT run: CI remote, Windows, `next build`, a deterministic "table already exists" loser (timing-dependent; reasoned from Drizzle's migrate order instead).

## Status of previous items

| Item | Verdict | Evidence |
|---|---|---|
| Schema keys (deviation 1) | **Resolved** | `results.ts:11,22,28`: `check_results` PK (handle, check_item), `image_checks` PK handle, no `sku` column; `0000_init.sql:88-107` agrees; matches `db.py:71-82,94`. `reviews.product_key` and `signoffs.sku` untouched. `schema-keys.test.ts:12-37` checks PKs via `pragma_table_info` and two handles sharing a SKU keep separate rows. Snapshot regenerated, drift gate clean. Comments/docs rewritten (`catalog.ts:6-8`, `dev-setup.md` keys bullet). |
| N1 migrate silent-skip | **Resolved** (one new Medium, M1) | `migrate.ts:41-54` applied must be a prefix of bundled (hash + `created_at`, in order, `applied > bundled` refused); catch re-asserts then returns only if `applied() === bundled.length` (`:104-105`); busy errors retried, anything else thrown (`:106`). Reproduced old-DB case now throws `IncompatibleSchemaError` and leaves the old DB untouched (`migrate-compat.test.ts:35-51`). |
| N3 heartbeat abort | **Resolved** | `worker/index.ts:71-92`: abort on 0 rows at once, on exception only after `MAX_HEARTBEAT_FAILURES = 3`; success resets `failures` (`:76`); interval cleared on abort (`:89`, was firing repeatedly before). 4 tests in `heartbeat.test.ts` incl. reset streak and exact 3 calls then stop. Residual: R1. |
| N4 PyType | **Resolved** | `odoo.ts:9` `['int','float','str','bool','None']`, `isPyType` `:12`; path convention and raw-text derivation rule documented in the column comment (`:20-31`, incl. "refuse when `{}` and a numeric field exists"); `py-types.test.ts` reads the committed fixtures: every type name is a PyType, all 5 occur, `components[0].qty` has int/float/None. Residual: R3. |
| N5 restore doc | **Resolved** | `dev-setup.md:50`: stop web + worker, delete `-wal`/`-shm`, then copy. |
| N6 lock lows | **Resolved** | (a) message names pid, heartbeat age, expiry and how to clear (`worker-lock.ts:20-34`, test `worker-lock.test.ts:184-194`); (b) `Number.isInteger(pid) && pid > 0` (`:57`), tests for 0, -1, 1.5 take the lock over. (c)/(d) unchanged, acceptable. |
| N9 | **Resolved** | `claim-racer.mjs:27` fixed literal. |
| N2 | **Resolved** | same as schema keys. |
| N7 (SHA pins, drift-step timeout), N8 (Windows graceful stop), N10 (backup retention), S8, S10, S12, S13 | **Not addressed, by design** | not in this diff; keep on phase 10 / 06 gates. |

## Critical
None.

## High
None.

## Medium

**M1. The new hash check fails on a CRLF checkout of an unchanged migration, and the error tells the user to delete the DB.** `migrate.ts:50-53`, no `.gitattributes` (`git ls-files --eol`: `attr/` empty).
- Drizzle's own check only compares `created_at`; the new code also compares `hash` = sha256 of the raw `.sql` text. Windows Git (`core.autocrlf=true`, default) checks out `0000_init.sql` with CRLF, so the same DB built from an LF checkout (macOS/Linux dev, WSL vs Windows, a DB copied between machines) no longer matches. Reproduced: LF-created DB + CRLF copy of the identical migrations -> `incompatible pre-release schema (applied migration #0 does not match ...)`. Windows is a supported target (CI leg), and the advice is destructive.
- Fix (one file): `.gitattributes` with `lib/db/migrations/** text eol=lf` (also stabilises the drizzle snapshot). Optional belt: normalise `\r\n` -> `\n` before hashing is not possible (hash is computed by Drizzle), so for the compare use `created_at` only plus the hash only when line endings are equal; simplest is just the `.gitattributes`.

## Low

- **R1. `progress()` has no transient-busy tolerance.** `worker/index.ts:107-112` (`setProgress` throws SQLITE_BUSY -> propagates into the handler -> job fails). Heartbeat now survives a busy blip but a handler calling `progress()` often (phase 05 scans) can still be killed by the same blip. Wrap `setProgress` in the same 3-try tolerance, or catch busy there and return "still alive".
- **R2. Message wording is wrong after the first release.** `IncompatibleSchemaError` always says "pre-release schema ... delete it" (`migrate.ts:28-31`), including `applied > bundled` (an older build opening a newer DB). After release that advice destroys data. Add a release flag or a second message ("this database is from a newer build; upgrade the app"), and drop the "delete" advice once numbered migrations exist.
- **R3. `PyType` is closed to five names but `type_name()` can emit others** (`_common.py:141` says "datetime ..."). Phase 06 import must map unknown names (probably `str`) or fail loudly; `isPyType` exists for that, nothing uses it yet.
- **R4. Drizzle hides the cause.** A failed migration surfaces as `Failed to run the query 'CREATE TABLE ...'`; the real reason (`table already exists`, `duplicate column`) is in `.cause`. Append `cause.message` when `runMigrations` rethrows, or the first support case will be unreadable.
- **R5. Test gaps in the new migrate logic.** No deterministic test for: busy retry (`isBusyError` via `cause`, verified by me: chain is `DrizzleError -> SqliteError code SQLITE_BUSY`), accept-after-error when a winner completed, DB with fewer applied than bundled but > 0 (verified by me: applies the rest, one backup). The 3-process race test passes, but it only proves "no crash", not which branch ran. Add the first two with a mocked migrator or a held `BEGIN IMMEDIATE`.
- **R6. Lock message.** `(stop the web app first if it is open)` is not needed (SQLite handles the concurrent DELETE) and Windows users usually have no `sqlite3` CLI; add an npm script (`worker:unlock`) in phase 06 or 10.
- **R7.** Two starters on a DB with a pending migration both call `backupBeforeMigrate` (two files, pid in the name, harmless); retention still open (N10).

## Migration hash check: correctness walk
- Fewer applied than bundled (verified): prefix check passes, one backup, only missing migrations run (Drizzle selects by `created_at > last`), final state 3/3.
- Concurrent first start: loser either waits out `busy_timeout` and fails SQLITE_BUSY(_SNAPSHOT) or, after a stale read, gets `table already exists` inside its own tx (Drizzle reads the last migration before `BEGIN`; first write acquires the snapshot after the winner committed). Both land in the catch; the winner's tables and the `__drizzle_migrations` row commit atomically, so a fresh read after the error is either complete (accepted) or empty and the original error is rethrown. No window where "tables exist but row missing" is accepted. 150 real opens: 0 failures.
- A real SQL error, a hand-made column without a journal row, empty `__drizzle_migrations` with tables present: all rethrown at once (no 150 ms back-off), nothing swallowed (verified).
- Only hole: M1 (line endings). `assertCompatible` inside the catch could itself throw busy in non-WAL mode; WAL is forced at open, negligible.
- Heartbeat counter: reset on success, cleared interval on abort, abort-on-false immediate; no leak (`finally` also clears, `:115`).
- Lock message: pid + age + expiry minutes + clear command; `Math.max(.., 0)` guards clock skew.

## Done well
- Fixed exactly what was asked, with tests that fail on the old behaviour (old-DB reproduction, 0/-1/1.5 pids, streak reset, exact call count after abort).
- The implementer deviation (tolerate a migrate error only after proving the DB complete) is correct and narrower than the original swallow: accepted. Looking through `cause` is verified against the real Drizzle error shape.
- Schema now 1:1 with Python for results/images; `image_checks.fingerprint/feedback` kept as additive columns.
- Docs updated in the same commit set (in-place init rule, WAL restore, keys, heartbeat).

## Plan follow-ups caused by the handle-key decision (controller to apply)
Files: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261130-1751-nextjs-pdp-audit-port/`
- **phase-04** line 32: `saveResults(sku, items, results)` upsert "khoá SKU" -> `saveResults(handle, ...)`, PK (handle, check_item) (Python `runner.py:63` passes `p["handle"]`). Line 45: parity row key (sku, check_item) -> (handle, check_item); the fixtures are already by handle, no key translation. Line 33: site<->Odoo matching stays by SKU; state explicitly that a product with NULL SKU matches nothing and gets the Python "Not in Odoo export" rows, results still stored under its handle. Line 73 "mọi dòng SKU×check" -> handle×check.
- **phase-05** line 58: "ghi `products.sku` = product_key" contradicts the schema; write `handle` as PK and `sku` = real variant SKU or NULL (empty string -> NULL), never the product key.
- **phase-06** line 29 (and 36, 44, 71): drop "`check_results`/`image_checks` map handle->sku" and "collection_products (handle->sku)"; both copy as is (collection_products has no sku column since round 1). "báo handle không map được SKU" / "0 handle không map" become a warning "duplicate or missing SKU" (information only, product_key falls back to handle). Line 34: `GET /api/products/[sku]` -> `/api/products/[handle]`; mutations (`POST /api/reviews`, `/bulk`, `/api/signoffs`) receive handle and the server derives `product_key = sku || handle` with the one helper in `lib/signoff/product-key.ts`. Line 79 risk row: results can no longer collide; the remaining collision is only `reviews`/`signoffs` (same as Python), mitigation = log duplicate SKUs at catalog refresh/migrate. Add: derive `odoo_products.data_types` from raw `data` text before `JSON.parse` (odoo.ts comment) and map unknown Python type names (R3); `image_checks` migrate copies by handle, `fingerprint` is new (recompute, phase 09).
- **phase-08** line 37 and 52: `/products/[sku]` and `products/[sku]/**` -> `[handle]` (collection pages already use handle); product links in grids use handle; history/"badge kết quả đã đổi" read results by handle and reviews by `product_key`. Line 77: compare grid order by handle list by position (not SKU).
- **phase-09** (not listed by the controller but affected): line 25 and 57 "map handle->SKU lúc import" removed (manifest already by handle, DB now too); line 34, 44, 67 `image_checks` keyed by handle; line 36 feedback API `{sku, checkKey, ...}` -> `{handle, checkKey, ...}`.
- **phase-10 / docs**: add `.gitattributes` (M1) and a Windows migrate-twice check to the gate.

## Actions in order
1. M1: add `.gitattributes` (`lib/db/migrations/** text eol=lf`), plus a test or CI note that an LF/CRLF copy opens (optional).
2. R2 + R4: reword the incompatible-schema message after release and append `cause.message` on rethrow.
3. R1: make `progress()` tolerate a transient busy like the heartbeat.
4. R5: deterministic tests for busy-retry and accept-after-complete.
5. Controller: apply the plan edits above (04, 05, 06, 08, 09).
6. Carried: N7/N8/N10, remote CI (ubuntu + windows), `next build`.

## Numbers
- Type coverage: strict + `noUncheckedIndexedAccess`; no `any`/ts-ignore/eslint-disable in the diff (the `as` casts in `worker-lock.ts:57` and `migrate.ts:61` are narrow); not measured as a percentage.
- Tests: 65 passed / 12 files (46 before), 3/3 runs green; no coverage tool.
- Lint 0 findings; tsc 0 errors; drizzle drift: none.
- Files over 200 lines in the diff: none (`worker/index.ts` about 185).

## Still unresolved
- Owner: whether to take M1 via `.gitattributes` only or also relax the hash compare to `created_at`.
- Windows: CI not run, graceful stop and CRLF behaviour unverified on a real Windows box; `next build` not run.
- Whether `components[].qty` floats exist in the full Odoo data (sample: int/float/None all occur in fixtures; census still a phase 02 line).

## Tóm tắt (tiếng Việt)
Vòng 2 sửa đúng và có test thật: key `check_results` (handle, check_item) và `image_checks` (handle) giờ giống Python, `reviews`/`signoffs` vẫn theo product key; migrate không còn nuốt im lặng DB schema cũ (đã tái hiện: giờ báo `IncompatibleSchemaError`, DB cũ không bị đụng); heartbeat chỉ abort khi update 0 dòng hoặc lỗi 3 lần liên tiếp (đếm reset khi thành công, interval được clear); `PyType` khớp fixture (`None`, path `components[0].qty`); tài liệu restore đã có bước xoá `-wal`/`-shm`; lock báo pid, tuổi heartbeat và cách xoá lock, pid <= 0 bị coi là hỏng. Tôi chạy: 65/65 test xanh 3 lần, tsc/eslint sạch, drizzle-kit "No schema changes", 25 vòng x 6 process mở DB mới cùng lúc 0 lỗi, và các case riêng (DB có 1/3 migration, cột tạo tay không có dòng journal, bundle ít hơn DB).

Phần implementer lệch (migrate chỉ bỏ qua lỗi sau khi chứng minh DB đủ migration, hash khớp; nhận busy qua chuỗi `cause`): chấp nhận. Đã kiểm `cause` thật là `DrizzleError -> SqliteError SQLITE_BUSY`; không có cửa sổ nào chấp nhận "bảng có mà dòng journal chưa có".

Lỗi mới duy nhất đáng sửa (Medium, M1): so hash của file `.sql` nên checkout CRLF trên Windows (autocrlf mặc định) làm DB tạo từ checkout LF bị báo "incompatible" và khuyên xoá DB (đã tái hiện). Sửa một dòng: `.gitattributes` `lib/db/migrations/** text eol=lf`. Lows: `progress()` vẫn chết khi gặp một lần BUSY; message sau release không nên khuyên xoá DB; Drizzle giấu `cause` nên log khó đọc; thiếu test tất định cho nhánh busy-retry/accept-after-complete.

Follow-up plan do quyết định key handle: phase 04 (`saveResults(handle…)`, parity key handle×check, SKU rỗng không khớp Odoo), phase 05 (không ghi `products.sku` = product_key), phase 06 (bỏ map handle→sku cho results/images/collection_products, API `/products/[handle]`, server tự suy product_key, suy `data_types` từ text thô), phase 08 (`/products/[handle]`, so thứ tự grid theo handle), và phase 09 (image_checks/feedback theo handle, bỏ map handle→SKU).

Điểm 9.3/10, chưa đạt ngưỡng auto-approve 9.5 chỉ vì M1; thêm `.gitattributes` là lên ≥ 9.5.

**Status:** DONE_WITH_CONCERNS
**Summary:** All round-1 items (schema keys, migrate silent-skip, heartbeat, PyType, restore doc, lock lows) resolved with evidence; implementer deviation accepted. One new Medium (CRLF hash false positive with destructive advice) and a few Lows.
**Concerns/Blockers:** M1 (`.gitattributes` for migrations), R1 progress() busy tolerance, R2/R4 error wording and hidden cause, remote CI/Windows/`next build` not run.
