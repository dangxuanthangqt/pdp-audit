# Re-review: Group A fix round (phases 00/01), diff `b5f69c2..HEAD`

Verdict: **APPROVE WITH MINOR FIXES** · Score **8.8/10** (auto-approve needs >= 9.5, 0 critical: not reached) · Status: DONE_WITH_CONCERNS

## Scope
- `pdp-audit-web`, 5 commits 81090d0, 4d2e6a3, 04b1581, 38ad844, 20aae6b; 46 files, +5.9k/-1.2k (about 4.4k are regenerated fixtures).
- Read in full: `worker/index.ts`, `worker/main.ts`, `lib/db/{worker-lock,time,migrate,jobs-repo}.ts`, schema diffs, `0000_init.sql`, new tests, CI yml, `scripts/python/{_sample,_scrub_public_tokens,run-all,export-html-samples}.py`, `.gitignore`, `docs/dev-setup.md`. Python reference: `audit/db.py`, `audit/signoff.py`, `runner.py`, `views.py`, `seasons.py`.
- Ran: `npm test` 46/46 pass (3 consecutive runs, no flake), `tsc --noEmit` 0 errors, `eslint .` 0 findings, CI allowlist snippet against the real lockfile (passes; 4 install-script entries = 2 nested esbuild, esbuild 0.28.2, fsevents), `drizzle-kit generate` against a scratch copy of the migrations ("No schema changes"), 8-process lock race (1 WIN, 7 `WorkerLockError`), committed `MANIFEST.json` re-hash (66 files, 0 mismatch, 0 `large/` entries), scrub idempotency + leftover scan over every committed fixture (0), secret-pattern grep (AIza/pk_/shpat_/ghp_/AKIA/private key: 0).
- NOT run: `next build`, CI on a remote, Windows, `run-all.py --twice` (needs the Python env + live DB, and writes into the repo), Python parser re-run against committed HTML (Python deps not installed here; checked by static comparison instead, see W7).

## Status of W1-W8

| # | Verdict | Evidence |
|---|---|---|
| W1 stale recovery | **Resolved** | Recovery only in `start()` after the lock: `worker/index.ts:140` (`failRunningJobs`); `tick()` (`:112-116`) has none. `setProgress` writes `heartbeat_at`: `jobs-repo.ts:46-55`. Lost job: `touchHeartbeat` returns changes (`jobs-repo.ts:34`), abort at `index.ts:67-77`, `progress()` throws `JobLostError` `:83-91`, discarded result logged `:92-98`. Singleton: `worker-lock.ts:50-61`. Tests: `worker-lock.test.ts:27-62` (my exact scenario: A starved, B refused and cannot claim), `:64-76`, `:119-169`. 8 real processes race: exactly 1 winner. |
| W2 SKU PK / collisions | **Resolved for products, residual in results** | `products` PK handle, `sku` nullable + `ix_products_sku`: `catalog.ts:12-15,40`, `0000_init.sql:37-41,63`. `collection_products` PK (collection, handle): `catalog.ts:60-72`. Upsert collision on products is now impossible. Residual: `check_results`/`image_checks` still key by `sku||handle` (deviation 1, N2). |
| W3 timestamps | **Resolved** | `lib/db/time.ts:37-48` equals `datetime.now().isoformat(timespec="seconds")` (local naive, seconds truncated, not rounded); `hourCycle: 'h23'` (midnight = 00); invalid `PDP_TIMEZONE` throws; `time.test.ts` covers shape, truncation, override, midnight. Only DB writers (`jobs-repo`, lock, backup stamp) use it; no `toISOString()` left in `lib/worker/app` (only `tests/unit/db/helpers/claim-racer.mjs:27`, test-only). Epoch ms in the lock row for expiry maths is the right call (naive strings are ambiguous). |
| W4 all-PASS sample | **Resolved** | `_sample.py:24-45`: baseline + top-up to 2 per (check_item, status), rarest first, ties by sha1; no randomness. Result: 111 products x 17 = 1,887 rows, 52 pairs, 18 FAIL / 19 MANUAL / 2 NO_REFERENCE; every pair has `min(2, full)` (checked from `check-sample-selection.json`; only `name_pack_hyphen|FAIL` has 1 because the full set has 1). `product-inputs-sample.jsonl` handles == results handles. Context file added so the sample is self-contained. |
| W5 int/float | **Partially** | Decision + storage done: `odoo_products.data_types` (`odoo.ts:17`, `0000_init.sql:85`), price/compare_at documented as float-by-name (`catalog.ts:6-9`), fixtures carry `python_types` (111/111 records). The fingerprint formatter itself is phase 02/06 work (not in this diff, fine). Gaps: N4 below. |
| W6 entry guard / smoke | **Resolved** | `worker/main.ts` has no guard; `package.json` worker script points to it; `worker-process.test.ts` spawns the real entrypoint, claims noop, refuses a second worker (exit 1), SIGINT -> exit 0, no running job, lock row removed; in the required suite (`vitest.required.ts:6`) so it runs on the Windows leg. Caveat N8. |
| W7 public tokens | **Resolved** | `_scrub_public_tokens.py`; committed HTML has `key_PLACEHOLDER<5 digits>`, `PLACEHOLDER_ACCESSTOKEN`, `PLACEHOLDER_STOREFRONTTOKEN`, `PLACEHOLDER_SMARTYAPIKEY`; the 4 original tokens do not occur anywhere in the tree. `scrub()` is idempotent on every committed file and `leftovers()` is empty. HTML/parsed.json consistency: parsed.json is recomputed from the scrubbed body (`export-html-samples.py:169-189`, `commit()` calls `reparse` on the scrubbed text), and the placeholder key in `parsed.json` is a subset of the keys in the HTML for every collection/synthetic page. I could not re-run the Python parsers here (deps missing), so consistency is shown by construction + key comparison, not by re-execution. Synthetic fake keys (`key_AbC123xyz`, 11 chars) stay intact: intended. The 32-hex strings left in HTML are CDN asset ids / `scriptVersion`, not credentials. |
| W8 MANIFEST | **Resolved** | Two manifests (`run-all.py:34-35,68-96`); committed one has 66 files, all hashes verify, `source.audit_db.snapshot_sha256` + Odoo export sha256; `reset_db_copy()` per export from a once-frozen VACUUM snapshot, so `--twice` no longer depends on the live DB. |

Suggestions: S1 done (derived columns dropped), S3 done (`ix_check_results_item_status`), S4 done (`getJob` inside `try`), S5 done (SIGHUP/SIGBREAK, `stop()` try/catch), S6 done with N5, S7 mostly (timeout, concurrency, drift gate, allowlist done; actions still `@v4`, not SHA-pinned), S9 mostly (`*.db*`, `*.sqlite*`, `*.xlsx` added; `/*.csv` rule unchanged), S11 done (`record_id` gone). S2, S8, S10, S12, S13 untouched (S8 still open: drift gate cannot see a schema file missing from `drizzle.config.ts`).

## Critical
None.

## High
None.

## Medium

**N1. Old-schema databases are silently left on the old schema (reproduced).** `lib/db/migrate.ts:52`, `_journal.json` `when` changed (1796037275131 -> 1796038680178), `0000_init.sql` edited in place.
- Drizzle re-runs 0000 on a DB that already applied the old 0000 (newer `when`), it fails with "table already exists", and `if (pending() === 0) return;` swallows it (applied count 1 == total 1). I built a DB from the `b5f69c2` migration, opened it with HEAD: `openDatabase` succeeded, `products` columns are still `sku,handle,...,price_cents`, `odoo_products.data_types` missing. Any dev/test DB created before this round (and any created after the next in-place edit) is wrong with no error; first symptom would be a runtime "no such column".
- Fix (2 lines each): (a) in the catch, return only when the error is a lock/busy error AND `pending()===0`; rethrow everything else (`err.code?.startsWith('SQLITE_BUSY') || /locked/`). (b) state in dev-setup: "until the first release the init migration is edited in place; delete `data/` after pulling a schema change", or add a real `0001`. Because deviation 1 may change the schema again, decide now which of the two rules applies.

**N2. Deviation 1 (check_results / image_checks keyed by product key) loses data silently in the edge case it describes.** `results.ts:3-6`, `docs/dev-setup.md` keys bullet. See recommendation below. The comment promises "later phases flag such products MANUAL" but nothing implements it, and it would itself be a parity break (Python gives normal PASS/FAIL).

**N3. One transient heartbeat error kills a healthy job.** `worker/index.ts:71-77`: the `catch` logs and then falls through to `job$.abort()`. A single `SQLITE_BUSY` after the 5 s busy timeout (web process holding a long write, WAL checkpoint) aborts a job that is still `running`; the handler throws AbortError and `failJob` marks it failed. Before this round the error was only logged. Fix: abort immediately only when `touchHeartbeat` returns false (job truly lost); on exceptions count consecutive failures and abort after 3 (about 30 s).

**N4. `PyType` vocabulary and path convention differ from the fixtures.** `odoo.ts:5` uses `'none'`; fixtures (`_common.type_name`) write `"None"` and also other class names (`datetime`). Fixtures key by path (`components[0].qty`, `image_urls[]`), the schema comment says "field -> Python type" with no path rule, so nested `components[].qty` (part of `ODOO_FIELDS`, hashed by the fingerprint) has no defined slot. Align now: use the fixture strings (or one mapping function in `lib/py-compat`), and document the path convention in `odoo.ts`. Phase 06 note: Python's stored `odoo_products.data` is JSON text with `19.0`; derive `data_types` from the raw text (or a tolerant parser) BEFORE `JSON.parse`, otherwise the 212 float SKUs cannot be recovered on migration. `{}` default silently means "treat as int by value": make the fingerprint refuse (or log) when `data_types` is `{}` and a numeric ODOO field is present.

**N5. Restore instruction is unsafe for WAL.** `docs/dev-setup.md:50`: "restore by copying that file back over the database". With a stale `pdp-audit.db-wal`/`-shm` next to it, SQLite can replay old frames onto the restored file. Say: stop web + worker, delete `pdp-audit.db-wal` and `-shm`, then copy.

## Low
- **N6 (lock).** (a) PID reuse inside the 10 min window gives a false refusal after a crash/reboot ("Another worker is already running (pid N)") with no hint; Windows reuses pids quickly. Add to the message: "if no worker is running, wait for the lock to expire or delete the `worker_lock` row in `meta`". (b) `worker-lock.ts:39` accepts `pid <= 0`; `process.kill(0, 0)` signals the own process group and returns "alive" until expiry: require `Number.isInteger(pid) && pid > 0`. (c) `setProgress` refreshes only `jobs.heartbeat_at`, not the lock: a handler that computes synchronously for > 10 min with only `progress()` calls would lose the lock to a second worker (takeover path then self-stops the first one via `lockBeat`, so no data race, but the job is lost). Optional: refresh the lock from `progress()` too. (d) After laptop sleep a stale heartbeat + a quick second start can steal the lock for up to one beat; the old worker then stops itself (index.ts:128-136), acceptable.
- **N7 (CI).** `actions/*@v4` not SHA-pinned; allowlist is by package name not version; drift gate runs only on Linux (fine) but `drizzle-kit generate` on a real rename would prompt on a non-TTY and sit until the 20 min timeout: add `timeout-minutes: 2` on that step. `.gitignore` `/*.csv` rule (S9) still misses `sub/dir/sales.csv`.
- **N8 (Windows).** `proc.kill('SIGINT')` on Windows terminates the child; the test only asserts that it ends. Graceful Windows stop (Ctrl+C, SIGBREAK, SIGHUP on console close) and lock release on it stay unverified. Needs one manual check on Windows or a `windowsHide`/`CTRL_BREAK` harness; keep it on the phase 10 gate.
- **N9.** `tests/unit/db/helpers/claim-racer.mjs:27` still uses `toISOString().slice(0,19)` (UTC naive): harmless, but it contradicts the rule written in `time.ts`; use a fixed literal.
- **N10.** Backups accumulate without retention (`<data dir>/backups`); fine now, add a keep-last-N at phase 06 `db:backup`.

## Windows `process.kill(pid, 0)` (asked)
Node/libuv implements signal 0 on Windows as an existence probe: process gone -> `ESRCH`, access denied -> `EPERM` (treated alive, correct), exited-but-handle-open -> `ESRCH`. So `isProcessAlive` (`worker-lock.ts:26-33`) behaves the same on Windows as on POSIX; non-int32 pids throw and map to "dead". The weak spot is not the probe but pid reuse (N6a), bounded by the 10 min expiry. Expiry direction is the safer one: false "alive" only delays start, never allows two workers.

## Lock race analysis (asked)
- `attempt.immediate()` = `BEGIN IMMEDIATE`: read-then-write is one write transaction, busy_timeout applies, no read-to-write upgrade failure. 8 concurrent processes: 1 winner, 7 `WorkerLockError`.
- Release/touch both match on `json_extract(value,'$.token')`, so a worker that lost the lock can never delete or refresh the new owner's row (`finally` in `start()` is a no-op for it).
- `start()` order is acquire -> beat timer -> `failRunningJobs` -> loop; a refusal never reaches recovery, so a refused second worker cannot fail the first one's job (tested).
- Signals: second signal `process.exit(1)` skips lock release and DB close; next start sees a dead pid and takes over: acceptable. `process.on('SIGBREAK')` on POSIX is a harmless no-op listener.
- No window between `claimNextJob` and `runJob` in which `stop()` can miss the job (no await in between).

## Deviation judgement

**(2) startup-only recovery + singleton lock in `meta`: accept.** Matches the blueprint ("recover when the worker restarts"), better than my proposal (lock gives proof, not assumption), tested with real processes. Fixes: N3, N5, N6.

**(3) drop `collection_products.sku`: accept.** Matches Python (`seasons.py`, `views.py` join by handle).

**(1) check_results / image_checks by product key: recommend reverting to Python's handle key.**
Reasons, in order of weight:
1. Same-SKU handles collide: two handles with one SKU share one row, the second scan overwrites the first, no error. Python keeps both. Real data has 0 duplicates today, but the whole point of W2 was that Shopify allows them.
2. Identity stability: handle is stable across SKU edits; the product key is not (SKU assigned later: `handle` -> `SKU`). Python keeps results and the 742 expensive AI `image_checks` (with human verdicts in `feedback`) through that; the product-key version orphans them. `image_checks` even stores `handle` already as a secondary column.
3. 1:1 port principle: golden fixtures (`check-results-sample.jsonl`, 140,369 rows) are keyed by `handle`; `views.py:110,302,326,391`, `seasons.py:136`, `image_desc.py:60` all read by handle. The parity harness then compares row-for-row with no key translation, and phase 06 drops its "handle -> sku" migration step (rows copy as is).
4. Read-path cost: with product key, "results -> product" joins need `p.sku = c.sku OR (p.sku IS NULL AND p.handle = c.sku)` (index-hostile, ambiguous on duplicates) or a stored generated column; with handle it is a plain PK join.
5. The "flag as MANUAL" safeguard in the comment is itself a parity break and unimplemented.

Keep the product key only where Python does: `reviews.product_key`, `signoffs.sku` (human decisions keyed by SKU-or-handle, same latent duplicate-SKU weakness as Python, port as is; optionally log a "duplicate SKU" warning at catalog refresh, which is additive and does not change results).
Cost now is low: `results.ts` (rename `sku` -> `handle` in `check_results`, make `image_checks.handle` the PK and drop its `sku`), `0000_init.sql` + snapshot regenerate, schema comment, dev-setup keys bullet, plan phases 04/06/08 (`saveResults(handle, ...)`, route `/products/[handle]` or resolve key -> handle at the edge). Phase 03 must write `NULL` for an empty SKU (Python uses `sku or handle`, so `''` == missing) and use the same helper for `product_key`. Apply N1 (a) at the same time because it is another in-place edit of 0000.

If the owner still prefers product key: add a stored `product_key` generated column + index on `products`, make the catalog refresh report duplicate keys explicitly (fail the product, not the batch), and write the parity exception in the plan. I do not recommend it.

## Edge cases turned up
- Scrub rule 2 matches any key ending in `token`/`api_key`; a non-secret field with such a name and a 12+ char value would also be replaced. Harmless for fixtures (parsed.json recomputed) but means the committed HTML is not byte-equal to the site; README says so.
- `reset_db_copy` + once-frozen snapshot makes `--twice` deterministic; `source.audit_db.source_mtime_utc` in the committed manifest will change on each regeneration (expected, informational).
- `nowIso()` with `PDP_TIMEZONE` different from the machine zone makes TS and Python write different clocks into the same DB during a parallel run; `.env.example` warns, keep the two equal.
- DST end: naive local time repeats an hour; same as Python, documented in `time.ts:11`.

## Done well
- Lock row stores epoch ms next to the human string: expiry is timezone-proof.
- `JobLostError` + `progress()` throwing: handler loops stop by themselves; discarded results are logged, not silent.
- Tests are real: separate processes for lock and entrypoint, thread race kept, backup test restores the pre-migration state and checks the copy is pre-migration.
- Fixtures: stratification is deterministic and self-describing (`check-sample-selection.json` records the pair counts), manifests split by commit status, scrub verifies itself (`leftovers()` aborts the export), install-script allowlist checks the lockfile before `npm ci`.
- Schema now matches Python more closely (handle PK, `ix_products_sku`, no derived columns).

## Actions in order
1. Decide deviation 1 (recommend: revert to handle for `check_results`/`image_checks`), update schema, snapshot, docs, plan phases 04/06/08.
2. N1: narrow the swallow in `migrate.ts:52` + dev-setup rule for in-place edits of 0000.
3. N3: heartbeat aborts only on 0 rows or after 3 consecutive errors.
4. N4: align `PyType` with fixtures, document the path convention (`components[i].qty`), note raw-text derivation for phase 06.
5. N5: fix the restore sentence (WAL files).
6. N6 (message hint, pid > 0), N7 (SHA pins, drift-step timeout), N9.
7. Run on a real remote: ubuntu + windows legs, `next build`, then one manual Windows Ctrl+C / console-close check (N8).

## Numbers
- Type coverage: strict + `noUncheckedIndexedAccess`; 0 `any` / ts-ignore / eslint-disable in new code (grep); not measured as a percentage.
- Test coverage: not measured (no coverage tool); 46 tests / 8 files, all in the required suite, 3/3 green runs.
- Lint: 0 findings; typecheck: 0 errors.
- Largest source file: `worker/index.ts` 170 lines (< 200).
- Fixtures: 66 committed hashed files verified; sample 111 products, 1,887 rows, 52 (check_item,status) pairs, 18 FAIL rows.

## Still unresolved
- Owner call on deviation 1 (this report recommends handle).
- Windows: CI not run, graceful stop on Windows unverified, `next build` not run.
- Python parser re-run over the scrubbed committed HTML not re-executed in this review (shown by construction only).
- S8 (schema file list), S10 (cwd-relative migrations dir), S12 (Origin/Host checks for state-changing POST), S13 (exceljs/uuid) still open by design.
- Whether `components[].qty` is ever a Python float in the full Odoo data (sample: always int); needs one census line in phase 02.

## Tóm tắt (tiếng Việt)
Vòng sửa này tốt: W1 (worker khôi phục job sai), W3 (timestamp), W4 (mẫu toàn PASS), W6 (entrypoint), W7 (token public), W8 (MANIFEST) đã xong hẳn; W2 xong phần `products`/`collection_products` (key theo handle, `sku` nullable có index). W5 mới xong nửa đường (đã có cột `data_types` + fixture `python_types`, formatter để phase 02). Không có lỗi critical hay high. Tôi chạy thật: 46/46 test xanh 3 lần, tsc/eslint sạch, 8 process tranh lock chỉ 1 thắng, drift gate "no schema changes", hash manifest khớp 66/66.

Lỗi mới đáng sửa:
- DB cũ (tạo trước vòng này) mở bằng code mới **không báo lỗi nhưng vẫn schema cũ**, vì sửa thẳng `0000_init.sql` và `migrate.ts:52` nuốt lỗi "table already exists". Đã tái hiện. Sửa: chỉ nuốt lỗi lock/busy, và ghi rõ quy tắc xoá `data/` khi schema đổi.
- Heartbeat gặp một lỗi `SQLITE_BUSY` thoáng qua là abort luôn job đang chạy khoẻ (`index.ts:71-77`); chỉ nên abort khi update 0 dòng hoặc lỗi 3 lần liên tiếp.
- `PyType` dùng `'none'` còn fixture dùng `"None"` và key kiểu path (`components[0].qty`); cần thống nhất trước phase 02. Khi migrate từ DB Python phải suy ra kiểu từ text JSON thô trước khi `JSON.parse`.
- Tài liệu restore backup thiếu bước xoá `-wal`/`-shm`.

Về sai lệch (1): **nên quay về key theo handle như Python cho `check_results` và `image_checks`**. Hai handle trùng SKU sẽ đè nhau im lặng; SKU đổi thì mất kết quả (kể cả 742 kết quả AI đã có người xác nhận); fixture vàng và mọi query Python đều theo handle nên parity so từng dòng, phase 06 khỏi cần bước map handle→sku; cái "gắn cờ MANUAL" trong comment chưa ai làm và tự nó phá parity. Chỉ `reviews` và `signoffs` giữ product key (đúng như Python). Sai lệch (2) singleton lock + recovery lúc khởi động: chấp nhận, tốt hơn đề xuất của tôi. Sai lệch (3) bỏ `collection_products.sku`: chấp nhận.

Điểm 8.8/10, chưa đủ ngưỡng auto-approve 9.5. Sửa N1-N5 và chốt (1) là lên được ≥ 9.5. Windows/CI/`next build` vẫn chưa chạy.

**Status:** DONE_WITH_CONCERNS
**Summary:** W1, W3, W4, W6, W7, W8 resolved; W2 resolved for products (residual via deviation 1); W5 partial. No critical/high. Recommend reverting deviation 1 to Python's handle key for check_results/image_checks.
**Concerns/Blockers:** silent skip of in-place-edited 0000 on old DBs (migrate.ts:52, reproduced); heartbeat error aborts healthy job; PyType vocabulary mismatch; unsafe WAL restore doc; Windows/CI/next build not executed.
