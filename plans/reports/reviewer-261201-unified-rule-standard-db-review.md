# Review: unified-rule-standard (rules in SQLite) — adversarial plan review

Plan: `plans/261201-1055-unified-rule-standard/` (plan.md + phase-01..09). Code checked against `pdp-audit-web/` as of 2026-12-01.
Reviewer: reviewer agent. Read-only; no code, no network, no git.

## Verdict: READY AFTER SMALL FIXES

0 critical, 11 warnings, 9 suggestions. The design is sound: forward-only 0001 migration, auto pre-migrate backup, idempotent change sets, the equivalence gate that routes through the DB, a same-object cache. No finding forces a redesign. The warnings are mostly missing specifics in places where the code makes the naive reading wrong (where `ensureRulesCurrent` runs, what keys the cache, how rollback is ordered, a false parallelism claim). Fix W1-W7 before phase 03/04/06 start; the rest can be folded into the phase files as written.

## Scope
- Plan files: plan.md, phase-01..09.
- Code read: `lib/db/{migrate,client,migrate-cli,paths,pragmas,worker-lock}.ts`, `lib/db/migrations/meta/_journal.json`, `drizzle.config.ts`, `lib/migrate/{backup,run-migration,app-written-data,migration-tables}.ts`, `scripts/{start,backup,migrate-from-python}.ts`, `scripts/start/start-plan.ts`, `worker/main.ts`, `lib/rules/{load-all-rules,rule-sets,load-rule-file}.ts`, `lib/checks/context.ts`, `lib/jobs/{job-deps,enqueue}.ts`, `lib/views/data-status.ts`, `app/api/rules/route.ts`, `app/(pages)/rules/page.tsx`, `components/features/rules-reports/load-rules.ts`, `vitest.config.ts`, `vitest.required.ts`, `tests/e2e/support/{global-setup,app-under-test-processes,seed-run-directory,test-database}.ts`, `tests/unit/db/{migrate-compat,client-pragmas}.test.ts`, `tests/unit/rules/{rule-files-load,rule-cache-and-freeze}.test.ts`, `.gitattributes`, `docs/dev-setup.md`.
- Depth: full plan, targeted code.

## Acceptance (plan's own done-criteria)
| Criterion | Status |
|---|---|
| Phase numbering 01-09, chain `01 ∥ 02 → 03 → 04 → 05 → 06 → (07 ∥ 08) → 09` | Consistent in plan.md and phase "Next Steps", EXCEPT 01 ∥ 02 is not independent (W7) |
| Effort sum 47h | Correct (4+5.5+6+6.5+3.5+7.5+5+6+3). But plan "closes at 08", so the executable plan is 44h; 09 is a deferred follow-on |
| Moot items marked | Yes (plan.md "Không còn áp dụng" for W4/W8/S3, W-3/W-7/W-9/S-1) |
| File ownership disjoint | Mostly; three overlaps (W11) |
| Done-criteria executable | Yes, with the gaps below (W5 cross-process test, W8 setupFiles). The phase 06 grep (item 9) is valid shell+regex |
| Rollback per phase real | Phase 03 and 09 rollback text is wrong or incomplete (W6) |

## Critical
None.

## Warnings

### W1. `ensureRulesCurrent` fingerprint ignores the importer inputs it depends on (silent stale DB, tests stay green)
Evidence: phase 04 Key Insights: `meta.rules_python_sha` = "sha của 6 bản sao quy tắc"; phase 06 Key Insights "Khởi động". The importer output also depends on `rules-sync/annotations.yaml` and on the importer code itself. Vitest builds its default source from the live importer every run (phase 04 Requirements, "Vitest"), so after an annotation or importer fix the tests see new rules while an existing DB (same copy sha) keeps the old import and is never refreshed. That breaks the owner's invariant (runtime == tested) without any red test.
Also: when the new change set is `null` (only comments changed in the copies), the plan does not say the sha is still written, so the check never short-circuits.
Plan change:
- phase 04: fingerprint = sha256(6 copies + `rules-sync/annotations.yaml` + `IMPORTER_VERSION` constant, a number bumped by hand on any importer or schema change). Store as `meta.rules_import_fingerprint` (rename from `rules_python_sha`; keep the pure copy sha in `source_ref`).
- Write the fingerprint in the same `BEGIN IMMEDIATE` transaction as the change set, also when `applyRuleChangeSet` returns `null`.
- Tests in `ensure-rules-current.test.ts`: annotation edit → re-import; `IMPORTER_VERSION` bump → re-import; comment-only change in a copy → no change set but fingerprint updated.

### W2. `ensureRulesCurrent` failure modes are only specified for the empty-table case
Evidence: phase 06 Key Insights: "Lỗi nhập … không làm sập app: bảng vẫn như cũ, nếu rỗng thì `RULES_EMPTY`". Gaps:
1. Non-empty tables + import failure (broken copy, validation error, DB write error such as disk full / read-only) → app silently keeps OLD rules while the copies and the Vitest source are NEW. Python would refuse a broken YAML.
2. If the call sits inside `getDbHandle()` (see W3) a thrown error makes `globalForDb.__pdpAuditDb` stay unset, so every request reopens the DB and re-runs the importer.
3. `RULES_EMPTY` text (phase 03: "Run `npm run rules:sync` (before cutover) or restore a backup") is wrong for Vi: her machine has no Python folder, `rules:sync` cannot work there.
4. No validation before commit: phase 03 `applyRuleChangeSet` takes `StandardRuleData` and writes it; nothing says `validateRuleSet` (phase 05) blocks a candidate with blocking issues, so a sync can write rules that then block every job.
5. Silent overwrite: any fingerprint mismatch replaces DB content with the importer result. Today that is correct (Python is the source), but if the edit-UI plan lands before phase 09 (09 waits for Vi's sign-off, can be weeks), UI edits (`source = 'ui'`) are clobbered at the next build.
Plan change (phase 04 + 06):
- Wrap the whole of `ensureRulesCurrent` (import + validate + write) in one try/catch; attempt at most once per process per fingerprint.
- Run `validateRuleSet` on the candidate before the write; on blocking issues write nothing (last-known-good stays).
- On any failure with non-empty tables: write `meta.rules_import_error` (message + fingerprint) and surface it as a blocking issue `RULES_STALE` (job and enqueue refuse; page banner). Decide explicitly in the plan; recommended blocking because the app must never run on rules other than the tested ones.
- `RULES_EMPTY` / `RULES_STALE` message by mode: Vi: "Run setup.bat again; if it persists restore the newest backup in data\backups"; dev (env or `RULES_SOURCE_OF_TRUTH`): mention `rules:sync`.
- Guard: if the newest `rule_change_sets.source` is not `python-sync`/`seed`, `ensureRulesCurrent` refuses to overwrite and records `rules_import_error`. Add a test.

### W3. Where `ensureRulesCurrent` runs: inside `getDbHandle()` is too broad and breaks other code
Evidence: phase 06 Key Insights: "chạy sau migration ở `getDbHandle()`, `worker/main.ts`, `scripts/start.ts`, `lib/db/migrate-cli.ts`". Code: `getDbHandle()` (`lib/db/client.ts:49`) is used by ~30 routes and loaders, by `scripts/backup.ts` (db:backup), and would be used by the new `db:rollback-rules`.
- `db:backup` would write rules (import) before copying: a backup command that mutates the DB.
- `db:rollback-rules` through `getDbHandle()` would migrate and re-import before dropping the tables.
- Every unrelated first request (`/api/jobs`) pays the importer (9 YAML + annotations) in the request path.
- Under Vitest any test calling `getDbHandle()` with a temp `PDP_DATA_DIR` would run the importer and see extra `meta` rows / tables; the plan does not say whether it runs there.
- `scripts/start.ts` deliberately imports only relative paths ("relative: no tsconfig paths from another cwd", `start.ts:26`); `lib/rules/import/**` and `load-rule-file.ts` use `@/…` aliases (`load-rule-file.ts:23`). Importing `ensureRulesCurrent` into `start.ts` breaks "runs from any cwd" (the .bat does `cd /d`, so Vi is safe, but the documented guarantee goes).
Plan change (phase 06):
- Keep `getDbHandle()`/`openDatabase()` pure. Call `ensureRulesCurrent(handle)` (a) lazily, once per process, from the default (database) path of `loadAllRules`; (b) explicitly in `worker/main.ts` and `lib/db/migrate-cli.ts` (this is what `setup.bat` runs on update, so it is the real "after a new build" moment on Vi's machine, state this in the phase). Drop it from `start.ts` (redundant with the worker and web, and the alias problem), or spawn `migrate-cli` as a child.
- `scripts/backup.ts` and `scripts/db-rollback-rules-migration.ts` must open with `openDatabase(file, { migrate: false })` and never call `ensureRulesCurrent`.
- State: `ensureRulesCurrent` never runs under Vitest (the default source override replaces the DB path).

### W4. `loadCheckRules()` can read a torn rule set (retail from version N, naming from N+1)
Evidence: `lib/checks/context.ts:54-59` calls `loadPriceRules()`, `loadNameRules()`, `loadDescriptionRules()`, `loadSettings()` separately. Phase 06 table: accessors become "không tham số, đọc từ `RuleSet` đã cache" and phase 06 Key Insights: "mỗi lần gọi đọc `meta.rules_version`". Each accessor call is therefore a separate version check. A sync or `ensureRulesCurrent` commit between two accessor calls (web starting while a job builds checkers, or `rules:sync` on the dev Mac during a worker job) yields checkers built from two versions.
Plan change (phase 06): `loadCheckRules()` takes one snapshot, `const rs = getRuleSet()` (or `loadAllRules()` once), and reads all six pieces from `rs`; zero-arg accessors remain only for callers that need a single file. Add `lib/checks/context.ts` to phase 06 ownership/Related Code Files. Test: inject a source whose `signature()` changes between calls; assert `loadCheckRules()` is internally consistent.

### W5. Cache keyed only by `rules_version`; cross-process visibility not actually tested
Evidence: phase 06 Key Insights "Cache" and risk table; phase 03 `createModelRuleSource(data)`; success criterion 7 "worker thấy thay đổi mà không khởi động lại"; phase 06 table row for `rule-cache-and-freeze.test.ts` uses "DB `:memory:`".
- Tests pass a different `source` (a model source with a broken unit) into `loadAllRules({ source })` (phase 06 table rows 24, 28). With a module-level `{version, ruleSet}` cache keyed by `signature()` alone, two model sources with the same signature string return each other's cached set (test pollution, or a green test that never ran the broken source).
- `:memory:` cannot have two connections, so "worker sees the change" has no stated test method.
- `load()` reads the version in a separate query from `signature()`; if a commit lands between them the cache stores new data labelled with the old version (self-heals on the next call, but the contract should say so).
Plan change: cache entry keyed by `(source identity, signature)`; an explicitly passed `source` bypasses the process cache or gets a per-instance id as signature (state which). `load()` returns the `rules_version` it read inside its read transaction and the cache stores that. Add a test on a temp FILE database with two `openDatabase` handles (WAL): handle B calls `applyRuleChangeSet`, handle A's next `loadAllRules()` returns a new object. Keep the `toBe` same-object test (`rule-cache-and-freeze.test.ts:43`).

### W6. `db:rollback-rules` and the phase 03/09 rollback text are incomplete or contradictory
Evidence: phase 03 Requirements (script), Risk table, Rollback section; phase 09 (no mention of the script).
1. Phase 03 Rollback: "git revert (bảng thừa vô hại với bản build có 0001)". Reverting the commit deletes `0001_*.sql`; the reverted build then meets a DB with 2 applied migrations and throws `IncompatibleSchemaError` (`lib/db/migrate.ts:46`). The rollback script is also deleted by that revert. Order must be: run `db:rollback-rules` on the new build first, then revert.
2. Script steps lack specifics: identify the 0001 row by `created_at = readMigrationFiles()[1].folderMillis` (or hash), not "dòng 0001"; `DROP TABLE` order `rule_changes` before `rule_change_sets` (FK, `foreign_keys = ON` in `pragmas.ts:36`); "xoá key meta `rules_*`": in SQL LIKE the `_` is a wildcard, use explicit keys or `ESCAPE`.
3. "dừng nếu worker đang giữ khoá" only checks the worker (`worker-lock.ts`). The web app holds a connection too; dropping tables under a running new-build web gives "no such table" and, if it restarts first, re-migrates and re-imports. Also a process that cached `rules_version = 1` would stay stale if the DB comes back at version 1 (W5 signature). Require the web to be down: probe `/api/health` (as `start.ts` `isHealthy` does) and refuse if it answers.
4. After cutover (phase 09) the DB is the only copy of the rules and their history; the script would delete it with a single command. Phase 09 does not retire or guard the script.
Plan change: phase 03 script steps as above; Rollback text: "1. stop web+worker; 2. `npm run db:rollback-rules` (backup `pre-rules-rollback-*`); 3. `git revert`. If the script is unavailable: restore `data/backups/pre-migrate-*.db` (remove `-wal`/`-shm` first, per dev-setup Restore)". Rollback leaves the 0001 snapshot, so re-applying later recreates empty tables and re-imports (history lost: say so). Phase 09: the script refuses unless `--force` once any change set has `source` ≠ `python-sync`, or after cutover; require `npm run rules:export` first, and delete the script in the "Xoá" list once the next plan has its own undo.

### W7. 01 ∥ 02 is not independent
Evidence: phase 01 owns `lib/rules/{rule-issue,decision-schema}.ts` (plan.md ownership line; phase 01 Architecture). Phase 02 Requirements use `decision?` "từ `lib/rules/decision-schema.ts`, phase 01" and `parseProductType`/`parseSharedUnit` return `RuleIssue[]`. Phase 01 Overview says "Phase 02 không phụ thuộc phase này" and plan.md chain has `01 ∥ 02`. Run in parallel, 02 does not compile.
Plan change: move `lib/rules/{rule-issue,decision-schema}.ts` (+ their tests) into phase 02 ownership (the types are the shared base), or make 01 → 02 sequential. Update plan.md ownership and the chain; recompute efforts (no change in total).

### W8. Vitest default-source wiring: wrong object, eager cost
Evidence: phase 04 Requirements: "`tests/helpers/use-imported-rule-source.ts` trong `setupFiles` của `vitest.config.ts`". `npm test` runs `vitest.required.ts`, which spreads `sharedOptions.test` from `vitest.config.ts` (it does not use the default export). A `setupFiles` added only to the default export's `test` leaves `npm test` without the override: tests then call `getDbHandle()` against `./data/pdp-audit.db` (a real DB exists there on the dev Mac). Separately, Vitest isolates modules per test file, so the "nhớ theo tiến trình" memo does not carry across the ~150 files; an eager setup file parses 9 YAML + annotations and compiles in every file.
Plan change: add `setupFiles` to `sharedOptions.test`; the setup file only registers a lazy factory (`setDefaultRuleSourceForTests(() => createModelRuleSource(import…))`), evaluated on first `loadAllRules()`. Add a test that fails loudly if `loadAllRules()` is called under Vitest without an override and `PDP_DATA_DIR` unset.

### W9. Existing tests and docs the migration breaks, and no run on a real DB copy
Evidence: `tests/unit/db/client-pragmas.test.ts:42-46` asserts the exact table list (`EXPECTED_TABLES`); phase 03 "Sửa" list does not include it. `docs/dev-setup.md:134` says `0000_init` is edited in place until the first release; phase 08 only mentions the rollback and sync parts of dev-setup. Phase 03 tests build the "old DB" from a synthetic 0000.
Plan change: phase 03 Related Code Files: update `EXPECTED_TABLES` (+5 tables) and the index list if indexes are added; phase 08 dev-setup: state that 0000 is frozen from this plan on (numbered migrations only; never edit 0001 after it is committed: edits give `IncompatibleSchemaError` on every dev DB that applied the draft). Add one manual step to phase 03 Success Criteria: copy the dev Mac `data/pdp-audit.db` (and Vi's parallel-run DB if available), open the copy with the new build, check `pre-migrate-*` exists, row counts of old tables equal, `PRAGMA integrity_check` ok.

### W10. History path scheme and write API fix choices that the edit-UI plan cannot change cheaply
Evidence: phase 03 Requirements: `rule-value-diff` "mảng so theo chỉ số"; `path` examples `price.prices.non_license`; `applyRuleChangeSet(handle, nextData, …)` takes the whole `StandardRuleData`; `rule_change_sets.source CHECK in (python-sync, seed, ui)`.
- Arrays of keyed objects (`packs`, `by_pack_size`, `fixed_by_pack_size`, `title_variants`, `card_bouquet_bundles`, `manual_prices`) diffed by index: inserting or removing one element rewrites every later element's leaves, so history reads as many unrelated changes and a later "undo" replaying `old→new` by path is fragile. The `path` text is persisted, so changing the scheme later means rewriting stored history.
- A whole-model signature means an editor that loaded at version N and saves a model built from stale state reverts someone else's change (lost update); there is no `expectedVersion`.
- A CHECK on `source` needs a SQLite table rebuild migration to add `import` (Excel), `undo`, etc., which the next plan already lists.
Plan change (phase 03): path segments for keyed arrays use their natural key (`packs[size=3]`, `title_variants[keyword=Gilded Gold]`), index only as a fallback for unkeyed arrays; define the key per path in `rule-value-diff.ts` and test insert-in-the-middle yields 1 change. Add an optional `expectedVersion` (or per-unit `expectedOld`) to the options. Drop the CHECK; validate `source` with zod/enum in code. JSON columns as above still allow one-field edits with history (read unit, set path, `parseProductType`, apply): the unit-per-row choice is fine.

### W11. Plan-level consistency: ownership overlaps, a build-time DB touch, effort
1. Phase 06 step 2 writes `docs/decisions/python-deviations.md` and `docs/parallel-run-log.md`, but plan.md gives `docs/**` to phase 08; phase 06 and 07 both edit `tests/unit/pages/pages-render-direct.test.ts` ("phase 07 sửa tiếp"); phase 06 edits `tests/e2e/support/*` and `app/api/rules/route.ts`/`lib/views/data-status.ts` that are in nobody's ownership line. None collide (06 → 07 sequential), but the "disjoint" claim is not literally true. Update plan.md ownership.
2. Phase 07 adds `/rules/catalog` (no search params): in Next 16 a page without dynamic APIs is prerendered at `next build`. The new loader reads the DB (via `loadAllRules` → `getDbHandle()`), so `setup.bat`'s build would open Vi's real DB (and, with W3 unfixed, run the importer) and bake a snapshot into the build. Existing pages set `export const dynamic = 'force-dynamic'` (`app/(pages)/rules/page.tsx:7`). Add to phase 07 requirements and Success Criteria: all three routes export `force-dynamic`; build with `PDP_DATA_DIR` pointing at a non-existent folder must not create it.
3. Total effort 47h includes phase 09 (3h), but the plan "đóng ở 08": set `effort: 44h` + 3h follow-on, or say so in plan.md.

## Suggestions
- S1. JSON columns: declare them as plain `text` and parse in `createDatabaseRuleSource` with try/catch. Drizzle's `text({ mode: 'json' })` parses inside the SELECT and throws on one corrupt row, taking down all units instead of yielding the planned per-unit blocking issue (phase 03 test "JSON hỏng ở một hồ sơ").
- S2. Add a phase 04 test: rows in `rule_catalog_notes` survive a `python-sync` (a naive "diff all DB units against `nextData`" would delete `catalog-notes/*`).
- S3. Equivalence-gate coverage: parity (1651) and Vitest run on the in-memory importer source, so the DB read path (zod on read, JSON round trip, `ensureRulesCurrent` on a real file) is proven only by the gate + phase 06 criterion 5 + E2E. That is acceptable; keep phase 06 criterion 5 (cp backup → new build → `python-sync` created at startup → diff == `D0`) mandatory, not optional.
- S4. The 3 gate normalisations are supported by the code: pack selection filters by `configuration` + size + subtype (`lib/checks/price/peer-mode.ts:100`, so cross-configuration order is irrelevant, within-configuration order is kept); naming configs go into a `Map` keyed by configuration (`naming/index.ts:58`); description lists are only used with `.includes` (`description.ts:61-118`). Keep the step 9 grep.
- S5. YAGNI candidates, all built now for a plan that does not exist yet: `validateUnitChange` + `related` on every check (phase 05, +~1h), `rule_catalog_notes` table + `CATALOG_NOTE_ORPHAN` + notes column in `/rules/catalog` (phase 03/05/07). Both are cheap to add with the edit plan (a new numbered migration is trivial). If the owner prefers them now, keep, but mark them as the first cut candidates if effort slips. `UNUSED_*` / `NAME_PATTERN_OVERLAP` are owner-requested: keep.
- S6. `.gitattributes`: add `rules-sync/** text eol=lf` (annotations are hashed if W1 is adopted; `rules/**` already covers catalog and the future seed).
- S7. Phase 04 "chống ghi Python" test with `chmod -R a-w` does not hold as root or on Windows; skip with a reason there, or assert by comparing file hashes + mtimes before and after instead.
- S8. In `worker/main.ts` the injected `handle` is separate from the `getDbHandle()` connection that `defaultJobDeps.loadRules` (`lib/jobs/job-deps.ts:27`) will open, so the worker holds two connections and runs `openDatabase` twice. Either set `globalThis.__pdpAuditDb = handle` in `worker/main.ts` or let `loadRules` take the handle.
- S9. Phase 06 table row for `/api/rules`: the response shape changes (`{ rules: [...] }` → `{ rules: {version,lastChange,issues}, config: [...] }`). Only tests consume it today (grep: `app/api/rules/route.ts` only), so no external break; note it in `docs/decisions/python-deviations.md` as a contract change anyway.

## Verified, no action needed (answers to the focus list)
1. Migration safety: numbering is right (`_journal.json` has only `0000_init`; 0001 is next; `.gitattributes` keeps migrations LF so hashes match on Windows). `backupBeforeMigrate` fires exactly for Vi's case (`applied() > 0 && applied() < bundled.length`, `migrate.ts:97`), uses `VACUUM INTO` with `:` stripped for Windows, and a failed backup aborts the migration. Web+worker concurrent start is already covered by `runMigrations`' proven-complete retry and `migrate-failure-and-race.test.ts`; `start.ts` migrates serially before spawning children. A fresh DB applies both migrations without a backup (existing test asserts no `backups` dir). `pre-migrate-*` files are never pruned (pre-existing; mention in dev-setup).
2. `db:migrate-python`: `TABLES` has no rule tables; `meta` copy only upserts source keys, so `rules_*` keys survive; the "app-written data" guard counts jobs/reviews/signoffs only, so rule rows do not trigger it and `--force` does not touch them. A `--to` new file gets 0001 but no rules until first app start, as the plan says. `db:backup` (`VACUUM INTO`) includes the new tables.
3. Concurrency of `applyRuleChangeSet`: `BEGIN IMMEDIATE` + re-check inside the transaction is correct (same pattern as `acquireWorkerLock`); busy timeout 5 s is enough for a 72-row write.
4. Windows: backup dir names, `path.join`, `VACUUM INTO ?` are fine; `rules/**` LF is enforced, so the copy hashes are stable on Vi's checkout.

## Done well
- Forward-only migration with an automatic backup, a tested rollback script, and a prefix-compatibility check that protects against silent skips.
- Gate design: DB write → read → compile compared with the old loader under `toStrictEqual`, with only three justified normalisations.
- Baseline-before-change procedure with a frozen Python DB and a diff-of-diff (`D0`) for the runtime switch.
- Single-writer unit model (per-row JSON validated with the old schemas as the contract with the checkers).
- Moot items from earlier reviews explicitly marked; owner decisions recorded and not re-opened.

## Actions in order
1. W7: fix 01/02 dependency (move shared types to 02 or sequence).
2. W1, W2, W3: rewrite the `ensureRulesCurrent` spec (fingerprint, failure modes, call sites, validate-before-write, overwrite guard).
3. W6: rollback script spec and revert order; phase 09 guard.
4. W4, W5: single-snapshot `loadCheckRules`; cache keyed by source identity; file-DB two-handle test.
5. W8, W9: Vitest `sharedOptions` + lazy factory; `EXPECTED_TABLES`; freeze-0000 doc; copy-of-real-DB check.
6. W10: path scheme for keyed arrays and optional `expectedVersion` before phase 03 writes `rule_changes`.
7. W11 and S1-S9 as the phase files are touched.

## Numbers
- Type coverage / test coverage / lint findings: not applicable (plan review, no code run).
- Findings: 0 critical, 11 warnings, 9 suggestions.

## Still unresolved
- Does Vi's parallel-run DB match the current `0000_init` hash? If it was created before an in-place edit of 0000 (allowed pre-release per dev-setup:134), `runMigrations` throws `IncompatibleSchemaError` before 0001 is even tried. Check on the real file before phase 03 ships (W9 manual step).
- W2 policy choice: should a failed import with non-empty tables block jobs (recommended) or only warn? Owner call.
- Does the owner want `rule_catalog_notes` / `validateUnitChange` now or with the edit plan (S5)?
