# Review: unified-rule-standard, added scope A-F (plan review, read-only)

Plan: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-1055-unified-rule-standard/` (plan.md + phase 01-09, VI).
Verified against `pdp-audit-web` (lib/rules, lib/scan, lib/sources, worker/jobs, vitest.*, tests/) and `lovepop-pdp-audit/audit/{db,data}.py`, `audit/fetch/odoo.py`.
Not repeated: findings of red-team / second review / DB review (no regression seen in them).

## Assessment
Scope A-F is mostly sound and the same-function reuse (`upgradePayload` for both file and stored rows, history keeps original payload+version) is right. Behavior-parity risk is low: seasons/columns/children go through the same compile + re-parse by the old zod schemas + `toStrictEqual` gate, and I found no path where the unknown-values report can alter check results if its failure is caught. But there is one design deadlock (C1), one hard-constraint break on ported tests (W1), one lost-independence regression (W2), and several data-layer holes that will force rework when the edit/import plan arrives (W3-W6). Fix before implementing 03/04; the rest are text/consistency.

## Critical

**C1. `upgrade` change set blocks every later import (RULES_STALE deadlock).** phase-03 §"Phạm vi thêm A" writes a change set `source: 'upgrade'`; phase-04 "Chặn ghi đè" refuses import when the latest change set has `source ∉ {python-sync, seed}`; phase-04 "Thứ tự trong ensureRulesCurrent" runs upgrade first, import second. After the first real schema upgrade, the latest set is `upgrade` -> the importer refuses, writes `rules_import_error`, `RULES_STALE` blocks all checks, and no `python-sync` can ever become "latest" again. Not tested (the plan's tests cover upgrade and guard separately). Latent today (steps list empty) but breaks the first shipped schema change on every machine.
Fix: guard = "latest change set whose source ≠ `upgrade` must be in {python-sync, seed}"; add test `upgrade -> sync of changed copy -> imports`. Same decision for phase-03 rollback guard (`db:rollback-rules` condition 2): either ignore `upgrade` or state that it blocks on purpose.

## Warning

**W1. `applyManualChildren(h, children)` breaks ported tests (phase-06 table row `lib/scan/bubbles.ts:45-55`).** `tests/unit/scan/bubbles-sub-collections.test.ts:63,72,82` (port-map entries, count in 249/249) call `B.applyManualChildren(c, yml)` with a YAML **path**; `tests/helpers/contracts/scan-contract.ts:88` types it `(db, file?: string)`. Row is not in the consumer list. Fix: `applyManualChildren(h, source?: string | CollectionChildren)`; string -> legacy path loader (`lib/rules/legacy`), default -> RuleSet accessor. Ported tests and contract stay untouched. Add both files to the consumer table.

**W2. Per-file independence lost for the catalog job (phase 06 table, seasons/Odoo/bubble rows).** `CHECKING_JOB_TYPES = scan, check, season` (`lib/jobs/job-types.ts:57`); `catalog`, `holidays`, `odoo-load` run while rules are invalid. `worker/jobs/catalog.ts` -> `lib/scan/catalog.ts:47` -> `site-links.ts:38` -> `applyManualChildren` -> `loadCollectionChildren()`. Today it needs only `collection_children.yaml`; with "accessor reads cached RuleSet" it fails on any unrelated unit error or `RULES_STALE`. The plan gives independence only to seasons pages/holiday job and Odoo columns, and does it with extra `loadSeasonsUnit()` / `loadOdooColumnsUnit()` next to unchanged accessors (inconsistent: table says "không đổi lời gọi" and "dùng loadSeasonsUnit()" for the same call sites).
Fix: one cache keyed `(source.id, version)` holding **per-unit results** (`{units: {seasons: ok|issues, ...}}`); `loadAllRules().ok` = all units ok; `loadSeasonsConfig()`, `loadOdooColumns()`, `loadCollectionChildren()` read only their own unit (today's behavior). Drop the `*Unit()` variants. Add test: broken `shared/retail`-type unit -> catalog job still applies manual children; `RULES_STALE` -> same.

**W3. Pure reorder of an ordered list is invisible to history (phase 03 `rule-value-diff`, "chỉ ghi lá đã đổi").** Keyed paths (`occasions[occasion=X]`, `columns[field=X]`, `parents[parent=X]`, `children[handle=X]`, `packs[size=..]`) ignore position, but order is behavior: `Object.keys(CFG.occasions)` order is asserted in `season-golden-parity.test.ts:27`, bubble `position` is stored from list order (`bubbles.ts:35`), `PACK_KEY_OVERLAP` depends on pack order (phase 05). A reorder gives "no leaf change" -> `applyRuleChangeSet` returns `null` (change lost) or writes the row with no history. Fix now (paths are permanent): when key sequence differs, emit a pseudo-leaf `{path: 'occasions', old: [keys], new: [keys]}` (path of the list itself); test: swap two occasions -> exactly 1 change, row written, `rules_version+1`.

**W4. Path grammar is under-specified and string lists use indexes (phase 03 W10 table).** Paths are stored forever. (a) Keys contain `.`, `/`, `]`, `=`, `’`: `St. Patrick’s Day`, `Divorce/Breakup`, `Bar/Bat Mitzvah`, `{n}-Pack`. A consumer splitting on `.` breaks. Define escaping (`\]`, `\\`) + a parse/format pair in `rule-value-diff.ts` with a round-trip test using those values. (b) New seasons lists (`keywords`, `exclude_keywords`, `excluded`, `google`, `hebcal`, `nager_sg`) and the 174+103 whitelist words have no natural key -> index paths; inserting one word shifts ~100 paths and detaches `{value, decision}` decisions (phase 02 stores decisions per item). Key string lists by value (`keywords[=christmas]`); order handled by W3's list pseudo-leaf. Also phase 04 test text "`occasions[occasion=…].keywords[…]`" must say which.

**W5. Interchange format cannot be byte-stable and cannot express delete (phase 04 "Định dạng tệp quy tắc", phase 09 step 2).** Header has `exported_at` and `rules_version`, yet test says "xuất hai lần -> bytes giống nhau", and phase 09 step 2 says `writeRuleFile(import(bản sao)) == rules-seed.json` (no DB version exists on the import side; `exported_at` differs). Also `readRuleFile` allows partial files but the format has no field saying "absent unit = keep" vs "absent unit = delete"; adding it later = `format_version 2`. Fix: inject `exportedAt`/`rulesVersion` as params (tests/seed pass fixed values) or exclude header from byte compare; add `"scope": "full" | "partial"` now (import of `full` may delete units, `partial` never); `readRuleFile` must also reject duplicate `unit`, `unit`≠`kind`, and `product-types/<slug>` ≠ slug(`value.configuration`) — add to round-trip test.

**W6. Odoo baseline absorbs the first real export (phase 07 "Lần đầu").** Recorder runs only after a reload (`lib/scan/odoo-load.ts:47-52`: same name+date -> `reloaded:false`, early return). On Vi's machine `odoo_products` is already filled, table `odoo_known_values` is empty, no reload happens until the next new export -> that export becomes the baseline and its new values are acknowledged silently, which is exactly what the report exists to catch. Fix: baseline from the **existing** `odoo_products` rows (before `tx.delete(odooProducts)`, or once at first ensure step), flag in `meta.odoo_values_baseline_at` written in the same transaction (not "table empty"), then compare the incoming file. Test: first load after migration with changed export -> new values reported.

**W7. "Known" semantics have gaps (phase 07 "Đã biết").**
1. Rows stay `new` forever after rules learn the value (profile/recipient/occasion added by sync). Banner/read model must show `status='new' AND NOT known-by-rules-now`.
2. If a needed unit (`shared/recipients`, `shared/seasons`, profiles) is invalid/stale at load time, derived-known is incomplete -> false `new` rows are persisted. Specify: skip recording and add a job warning, never write.
3. Use existing helpers: `isNotSetValue` (`lib/sources/odoo-fields.ts`; `NOT_SET_VALUES` is `'', Not Applicable, Not Set, False, None, -`, plan says only "rỗng / Not Set"); recipient match is casefolded (`spelling-recipient.ts:56`), so exact-key compare yields false `new`.
4. Only 3 of 8 fields have a rule-derived known set (configuration, recipient, occasion). State per field "derived source | baseline/ack only" in a table.
5. Pass the loaded `RuleSet` (or known-sets) into the recorder instead of calling `loadAllRules()` inside `loadOdoo` (also avoids rule parsing in ~15 ported/unit tests that call `loadOdoo` with `FakeOdoo`).

**W8. Recorder timing, identity, concurrency (phase 03 table `odoo_known_values`, phase 07).** (a) `first_seen_import_id`/`last_seen_import_id`: `loadOdoo` has no import id (only uploads have `odoo_imports` rows; dropped files and `ensureOdooLoaded` pass `importId` only after the load, `odoo-sources.ts:114-117`). Replace with `first_seen_at`/`last_seen_at` + `source` text, or thread the id explicitly. (b) Recorder runs after the products transaction; a worker death between them is never retried (same file -> `reloaded:false`). Record in the same transaction or store `meta.odoo_values_for = <source|date>` and re-run when it differs. (c) Upsert must be `ON CONFLICT DO UPDATE SET last_seen_at, product_count` and must not touch `status`/ack columns (CLI `odoo:ack-values` is another process; read-then-write would overwrite an ack). (d) Cap `unknownValues` in job result (e.g. 50 + total count). (e) Both branches of `worker/jobs/odoo-load.ts` (upload branch builds its own object) must carry the field.

**W9. `ODOO_COLUMN_REQUIRED_MISSING` blocks more than Python does (phase 05 table).** Plan says "Python cũng hỏng khi thiếu". Python (`audit/fetch/odoo.py:75-97`) raises only for `record_id`, `bundle_component_sku`, `bundle_component_qty` (KeyError); a missing `sku` or any of the other 20 fields just yields null (warnings). The set `ODOO_RECORD_FIELDS ∪ ODOO_COMPONENT_FIELDS` (25) is stricter, against phase 05's own principle (block only when checker input cannot be built). Fix: block only for those 3 (+ `sku`, since no product can load), warn for the rest; also state that `loadOdooColumns()` (Odoo load) depends only on schema + `ODOO_COLUMN_DUPLICATE_FIELD`, not on cross-checks, so a warning-level column problem never blocks an import.

**W10. `CHILDREN_DUPLICATE_HANDLE` is not harmless (phase 05 table).** `collection_children` PK is `(parent, child)` in both apps (`audit/db.py:108`, migration 0000 snapshot) and `storeChildren` (`bubbles.ts:35`) inserts without conflict handling after `toLowerCase()` (`bubbles.ts:57`). A duplicate (case-insensitive) makes catalog/season job throw in Python and here. Also keyed path `children[handle=x]` collides. Make it **chặn**, compare case-insensitively. Real data has no duplicates (checked).

**W11. Phase-06 step-9 grep and consumer table miss items.**
- `components/features/settings/settings-view.tsx:53` `hint="config/odoo_columns.yaml, chỉ đọc"` matches the step-9 regex and is not in the table (only `:65`); step 9 would fail. Also `load-settings.ts:17` message "file đang sai định dạng" (settings-view.tsx:58) becomes wrong.
- User-visible stale text outside the regex (no quote before the path): `components/features/season/season-part-a.tsx:50` ("config/seasons.yaml"), `components/features/collection-detail/bubble-table.tsx:18` ("collection_children.yaml"). Widen grep to `(rules|config)/[a-z_]+\.yaml` and review hits.
- `PDP_COLLECTION_CHILDREN_FILE` retired but still in `.env.example:31-32`, `vitest.config.ts:11` (04-owned), comment `vitest.required.ts:26`, and the phase-06 row keeps honoring it "in Vitest". Pick one: remove env everywhere, and let `tests/helpers/use-imported-rule-source.ts` (04) blank `shared/collection-children`; 06 edits that 04-owned helper, add to 06 ownership. Extend the `RULE_FILES|PDP_COLLECTION_CHILDREN_FILE` grep to repo root minus `docs/business-rules`, `plans`.
- Step-9 last clause "app lúc chạy không đọc file nào trong [config/]" is false by design: importer (startup fingerprint), `/api/rules?name=`, "Nguồn Python" block read the 9 copies. Reword: "no check/job/page reads them except importer + Python-source viewer".
- `tests/helpers/contracts/fetch-contract.ts:92` types `columnsFile`; add to 06 ownership if the option becomes `columns`.

**W12. Count/name inconsistencies.**
- phase-04 Success Criteria "72 + 5 đơn vị" -> 72 + 8 = 80.
- Cutover promotes **4** warnings to blocking in phase-05 table (`PACK_KEY_OVERLAP`, `ODOO_COLUMN_DUPLICATE_HEADER`, `CARD_BOUQUET_DUPLICATE`, `SKIP_LIST_MISMATCH`) but phase-08 "thêm 3 lỗi chặn" and phase-09 step 4 list 3 (omit `ODOO_COLUMN_DUPLICATE_HEADER`).
- phase-08 prose edits spec 05 §9 Part A + bubble source, but "Sửa:" file list omits `docs/spec/05-ket-qua-review-va-done.md` (line 155 names `config/se…`); `docs/dev-setup.md:226` (`calendar_max_age_days in config/seasons.yaml`) also missing.
- phase-01 DSL still `shared:<file>.<key>` / `config:<file>`; `config:` no longer names anything. Define `shared:<unit>.<key>` over the 8 names. Without catalog params pointing at `odoo-columns`/`collection-children`, `UNUSED_SHARED_PARAM` fires for them: exempt non-check inputs or list in `EXPECTED_WARNINGS` with reason.

**W13. Older-version rows read/written outside `ensureRulesCurrent` (phase 03 A).** Source "kiểm phiên bản trước khi parse" covers only TOO_NEW. Web renders (and `rules:export`, `rules:sync`) can see v(n-1) rows before the worker upgrades: either schema error or, in `applyRuleChangeSet`, a spurious diff (renamed field = delete+add) recorded as `python-sync`. Fix: `DatabaseRuleSource` upgrades older rows **in memory** via `upgradePayload` (pure, cheap); `applyRuleChangeSet` diffs against the in-memory-upgraded stored payload (or refuses if any row is below current); export always emits current `schema_version`.

## Suggestion

- S1 (YAGNI) `resolution` in `shared/odoo-columns` (7 prose strings): nothing in the app reads it (`loadOdooColumns()` returns `.columns` only, `rule-sets.ts:40`). Keep as one `note` string or drop; saves model + compile + gate surface.
- S2 Schema versioning cost is justified for the columns (cheap now, a migration later). Cuttable: `RULE_SCHEMA_UNKNOWN` can be folded into the schema error of that unit; keep TOO_NEW. Document that a step is per-unit-kind: a cross-unit restructure needs a new unit kind + importer change (`dev-setup` "Cách đổi cấu trúc quy tắc").
- S3 phase-02: file for `upgradePayload` is not named (ownership lists only `rule-{schema-versions,upgrade-steps}.ts`); `rule-schema-upgrade.test.ts` is not in "Tạo" and does not match the phase's `standard-` vitest filter; phase-03 filter omits `upgrade-stored-rules`. Name the file; add both tests to the success commands.
- S4 `lib/migrate/run-migration.ts` test ("bảng quy tắc y nguyên") should also assert `odoo_known_values` survives `db:migrate-python` (not in `migration-tables.ts`) and that `db:rollback-rules` drops it together with the baseline meta key.
- S5 `readRuleFile` partial file + stale base: file `rules_version` is only informational; document that import compares DB `rules_version` at read time (`expectedVersion`) and that a stale export silently replaces whole units (per-unit conflict detection is out of scope).
- S6 Test names fine, fingerprint (9 + annotations + `IMPORTER_VERSION`), 8 shared rows, 5 tables, effort sum (4+8+8.5+10.5+4.5+10.5+9.5+7.5 = 63) are internally consistent.

## Answers to the focus questions

1. **Behavior risk.** None found for check/season/bubble/Odoo-import results provided W1/W2/W10 are fixed. Season golden asserts occasion order (`season-golden-parity.test.ts:27`) and keyword regex parity (`season-keyword-regex-parity.test.ts:23`): compile must keep `occasions`/`parents`/`columns` key order; gate plan covers it. `exclude_keywords: null` vs absent, `label: null` vs absent must stay distinct (zod `nullable().optional()` in `schemas-config.ts:24,40`): add the `label: null` fixture beside "không label". Error texts: `OdooColumnError` text is in `lib/sources/odoo-parse.ts:30`, untouched until 09; asserted in `tests/unit/sources-extra/odoo-loader-edge-cases.test.ts:57` and `tests/e2e/odoo-upload.spec.ts:39`: phase 09 changes the text, so it must list those two tests (06's "không sửa kỳ vọng" holds only until 09).
2. **Consumer lists.** Seasons (9 call sites + 9 tests) complete. Odoo columns: add `settings-view.tsx:53`, `load-settings.ts:17/44`, `real-loaders.test.ts:123`, `odoo-loader-edge-cases.test.ts:57`, `fetch-contract.ts:92`. Children: add `bubbles-sub-collections.test.ts:63,72,82`, `scan-contract.ts:88`, `bubble-table.tsx:18`, `site-links.ts:38` (caller), `catalog.ts:47`, `.env.example:31`, `vitest.config.ts:11`, `vitest.required.ts:26`, `docs/spec/05:155`, `docs/dev-setup.md:226`.
3. **Consistency.** See W11/W12. Ownership: 01 ∥ 03 no collision (03 also touches `lib/db/schema/index.ts`, not in its ownership line: add). 07 ∥ 08 no collision (07 `lib/scan/odoo-load.ts`, `worker/jobs/odoo-load.ts`, 08 docs only). 06 references 07-owned `lib/scan/odoo-load.ts`/`worker/jobs/odoo-load.ts` in its table: say "no edit in 06" to avoid ambiguity. 06 needs `tests/helpers/use-imported-rule-source.ts` (04-owned; sequential, fine, list it).
4. **Versioning/history/interchange holes.** C1, W3, W4, W5, W13. The two upgrade paths (file vs stored) share `upgradePayload`: no divergence. `expectedVersion` per whole DB is adequate for one user. Delete semantics need `scope` (W5).
5. **Unknown Odoo values.** W6-W8. Must-never-block holds only if recorder is fully try/caught and skipped when rules are unusable (W7.2).
6. **Effort.** Added scope ≈ +19h (44 -> 63) is plausible per item (A ~4h, B 4.5h, C ~3h, D ~5-6h, E ~3h). Base looks optimistic, as flagged in the second review S-4: phase 04 (importer for 18 price shapes + 20 hand-copied decisions + fingerprint/failure/guard + 3 CLIs + format + gate) 10.5h and phase 03 (5 tables, diff with keyed arrays, upgrade, rollback script, pre-flight) 8.5h and phase 06 (~30 consumer rows + baseline + 1651 parity runs) 10.5h are the risk. Estimate 80-95h calendar-realistic; keep 63h only as a floor. Confidence medium.

## Done well
- Odoo load kept independent of unrelated rule errors (phase 06 row), with a regression test for the unchanged `OdooColumnError` text.
- One `upgradePayload` for file and stored rows; history never rewritten, original version stored per change.
- Seasons/children/columns gated by `toStrictEqual` against old loaders and `python-parsed-rules.json`, order-preserving `canonical-rule-dump`.
- Fingerprint now includes all 9 copies + annotations + `IMPORTER_VERSION`; effort/ownership/order lines in plan.md agree with phase headers.
- No cross-check invented between seasons and bubbles (verified: no data relation in `lib/season/**`, `bubbles.ts`).

## Actions in order
1. C1 guard fix + test (04, 03 rollback guard).
2. W1 `applyManualChildren` polymorphic signature; W2 per-unit results/accessors (06).
3. W3/W4 diff: list-order pseudo-leaf, path escaping, string lists keyed by value (03).
4. W5 export header/scope/validation (04, 09).
5. W6-W8 unknown-values baseline, known semantics, recorder timing/upsert (03 table, 07).
6. W9/W10 validator severities (05); W12 counts (04, 05, 08, 09).
7. W11 consumer table + grep; W13 in-memory upgrade; suggestions.

## Numbers
- Plan files read: 10; code files cross-checked: ~30. No code run (plan review). Tests/lint/coverage: n/a.
- Findings: 1 critical, 13 warning, 6 suggestion.

## Still unresolved
- Does Vi's `.env.local` set `PDP_COLLECTION_CHILDREN_FILE`? (retiring it would silently ignore it; check with owner.)
- Should a pure reorder of `occasions` be a history event at all (W3), or order be declared non-semantic for display-only lists? Owner decision; the plan must pick before 03.
- Should Odoo import be blocked when only warning-level column problems exist (W9)? Plan implies no; confirm.
- `RULES_STALE` while non-checking jobs (catalog/odoo-load/holidays) keep using last-good seasons/columns/children: accepted? (differs from today where the new file content is used immediately.)

**Status:** DONE_WITH_CONCERNS
**Summary:** Added scope A-F is consistent in structure; 1 critical (upgrade change set deadlocks import guard) and 13 warnings (ported-test break on `applyManualChildren`, lost per-unit independence for catalog job, history/diff holes, export determinism, unknown-values baseline, validator severities, missed consumers/grep, count mismatches).
**Concerns/Blockers:** C1, W1, W2, W3 should be resolved in the plan before phases 03/04/06 start; no blocker for 01/02.
