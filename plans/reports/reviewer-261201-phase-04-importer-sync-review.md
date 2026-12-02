# Review: phase 04 (Python importer, rules:sync, equivalence gate)

Verdict: **APPROVE** (DONE_WITH_CONCERNS). 0 critical. 8 warnings, 6 suggestions. W1-W3 should land before phase 06 consumes this; each is a few lines.

## Scope
- Reviewed: `lib/rules/import/**` (16 files), `lib/rules/rule-file/**`, `lib/rules/sources/default-rule-source.ts`, `scripts/rules-export-cli.ts`, `scripts/rules-sync/**`, `rules-sync/annotations.yaml`, `tests/helpers/{use-imported-rule-source,canonical-rule-dump}.ts`, 9 new + 7 changed tests under `tests/unit/rules/`, `vitest.config.ts`, `.gitattributes`, `package.json`, `.env.example`. Against phase-04 text incl. 02/03 notes, plan.md, review-log.md, phases 05/06/09 text.
- Depth: full for importer, ensure, sync, rule-file, gate; ran things.
- Ran: `npm run typecheck` clean; eslint on changed dirs clean; `npm run rules:check` exit 0 (72 product types, 8 shared); `vitest --config vitest.required.ts tests/unit/rules/` 30 files / 377 tests pass (10 s); full `npm test` 200 files / 4161 tests pass, 15 skipped (97 s; setup phase = 9% of tracked time). Importer = 78 ms module load + 56 ms run per test file that actually loads rules.
- All files < 200 lines (max 174, the annotations YAML). No secrets, no logging of data. No console output in `lib/`.
- Phase success criteria: all met (80 units, idempotent second sync, one-leaf change, never-writes-Python, fingerprint/annotation/IMPORTER_VERSION re-import, comment-only edit, broken copy + RULES_STALE + no retry via spy, `ui` guard, `upgrade` does not block).

## 1. Equivalence gate: strong; 3 normalisations justified

The gate (`tests/unit/rules/standard-equivalence.test.ts`) runs importer -> `applyRuleChangeSet` -> `createDatabaseRuleSource` -> `compileStandardRules`, then compares with the old loaders on the same 9 files. Checked what it actually proves:
- `toStrictEqual` AND `canonicalRuleDump` (keys, Map pairs, array items in order, `undefined` visible, `canonical-rule-dump.ts:6-10`) on `retail`, `naming`, `bundle`, `description`, `recipientAliases`, `settings`, `odooColumns`, `seasons`, `collectionChildren` (lines 63-90). Trademarks, `title_edge_cases`, `by_pack_size`/`fixed_by_pack_size`/`manual_prices` Maps compared in order (92-100). `loadCheckRules()` mirror proven equal to the real one on the old side (104), then both sides normalised the same way (105). Strong: it catches reorder of occasions, trademarks, pack sizes, columns, children.
- The three normalisations, grep-checked against checker code (the test header says "grep-checked in the phase 04 report", but no such report exists in `plans/reports/`; this section is that evidence):
  1. retail/naming `configurations` key order: only keyed access. `lib/checks/naming/index.ts:49` (`this.configs`), `:58` builds a `Map` by iteration, `:92` `Object.hasOwn` lookup, `:98` `compiled.get(cfg)`; `lib/checks/price/main-price.ts:78` and `peer-bundle.ts:85` `own(c.retail, cfg)` (`price-text.ts:38`). No `Object.keys/entries` over retail anywhere in `lib/checks`. Only display consumer: `components/features/rules-reports/rules-viewer.tsx` shows files in key order, so the Rules/Settings screen order changes from file order to slug order at phase 06 (UI only, flag in phase 06/07).
  2. `packs` grouped by configuration: only consumer `lib/checks/price/peer-mode.ts:100` `c.packs.find(e => e.configuration === cfg && size && subtype...)`: first match within one configuration; stable grouping keeps in-configuration order. `card_bouquet_bundles` (`index.ts:53`) is NOT normalised and is compared in order. Correct.
  3. 4 Cover/Inside lists: `lib/checks/description.ts:61,62,105,112,118` use `(cfg.x ?? []).includes(...)` only. Order irrelevant.
  Real data confirmed: `cover_inside_extra: []` is present in the file and compiled output (I diffed it), so the `?? []` in the test's normaliser (47, 82) masks nothing today.
- The gate does not weaken anything: the removed `standard-compile-real-rules` assertions (`old_sku_max` absent, `[36,12]` key order, `fixed_by_pack_size.get(5)`) are subsumed by full-file `dump` equality.

Gate gaps (S1, S2 below): no negative/mutation test proving the order checks can fail; real data only (survey shapes beyond the real files rely on phase-02 fixtures).

## 2. Importer correctness and strictness: good

- Shape survey enforced: `SURVEYED_SHAPES` (`python-to-standard-price.ts:17-32`) matches the phase-02 table (5 fixed shapes, variants, wreath_age, nesting, mode / mode+fixed_by_pack_size, by_pack_size, by_variant_keyword, pack, skip); anything else -> `PYTHON_SHAPE_UNKNOWN` naming the shape (test `rules-import-annotations.test.ts:59-69`). Name shapes (`naming-description.ts:16`), packs naming a non-pack/mode or unknown configuration refused (`price.ts:56-75`), `old_sku_max` in description and `title_edge_cases: null` refused (`shared.ts:17-22`), configuration named in a Cover/Inside list that does not exist refused (`naming-description.ts:46`), configuration in two lists refused (55-58), slug collision names both (`import-rules-from-python-copies.ts:39-45`), audited-in-one-file-only refused (49-51).
- Anchors: whole-configuration aliases only; any other alias, double anchor, alias to missing anchor, anchored name rule with extra keys -> refused (`anchor-pattern-sets.ts:21-75`). Same YAML options as the loader (1.2, core) so no divergence. Advent alias -> prices copied + note.
- Annotations: unknown configuration, missing item, multi-match, non-null price marked not-sold, unknown column field -> `ANNOTATION_INVALID` with "edit rules-sync/annotations.yaml" (`apply-annotations.ts`, `annotation-targets.ts`). Strict zod (`read-annotations.ts:31`). `not_sold` only on a price that is null in Python (`apply-annotations.ts:71`), so a Python price later filled in stops the sync rather than hiding. Missing group -> `ungrouped` warning only.
- `null` -> `unknown` default, not-sold only via annotation (2 entries). CRLF->LF: `copy-python-rule-files.ts:14` on bytes via latin1, tested with a CRLF Python file (`rules-sync-cli.test.ts:41-53`).
- Determinism: product types sorted by slug, fixed shared order, `pattern_sets` in naming-file order (test pins `['sentiment','pack','bundle']`).
- W/S: see W7 (annotation notes carry hard-coded values that can go stale, informational).

## 3. ensureRulesCurrent: matches the plan, with the points below

Confirmed: fingerprint = sha256(9 copies' names+bytes via `sourceRef`, annotations, `IMPORTER_VERSION`) (`rules-import-fingerprint.ts:23-27`); `sourceRef` (copies only) goes to `source_ref`. Order: upgrade -> `blocked` (`ensure-rules-current.ts:67-68`), fingerprint equal + rules present -> `current` (71), recorded failure for same fingerprint -> `failed` without running the importer (72-73), else import. Validate before write (`import-into-database.ts:65`); change set + fingerprint + error-clear in ONE `BEGIN IMMEDIATE` (68-75); overwrite guard re-checked inside the lock (69). Failure recorded once per (fingerprint, message) (`:55`), never throws (`:77-79`). RULES_STALE/RULES_EMPTY text is the plan's Vietnamese verbatim, plain for Vi, technical English line below with `npm run rules:sync` (`rules-import-status.ts:20-45`). Test `ensure-rules-current.test.ts` covers each plan bullet, including the spy proof of no retry (86-88).

Overwrite guard and REBUILDABLE list: `latestNonUpgradeSource` (`import-into-database.ts:48-51`) skips `upgrade` via `RuleChangeSource.enum.upgrade` and then asks `isRebuildableRuleSource` (`write-rule-change-set.ts:25-26`). **No duplicated list**; `rollback-rules-migration.ts` uses the same function. The earlier drift risk is closed. (`RULES_META_KEYS` in `lib/db/schema/rules.ts:88` repeats the two meta key strings but a test pins it against the constants, `ensure-rules-current.test.ts:136`.)

### W1 (warning): guard semantics are consistent in code but the implementer's "rules:sync after an app edit makes auto import work again" is false, and there is no documented override
- `rules:sync` goes through the same `importIntoDatabase` (`sync-rules-from-python.ts:51`), so after a `ui` change set it is refused exactly like startup (`RULES_IMPORT_OVERWRITE_REFUSED`). Only a `rules:sync` that passes the guard makes startup import "current" again (it writes fingerprint and clears the error). Nothing in `rules:sync` (usage `sync-rules-from-python-cli.ts:10`) lets a developer override on purpose. The only existing way out is `db:rollback-rules --force` (`rollback-rules-migration.ts:7-9`), which drops the whole history.
- Not reachable today: `RULE_CHANGE_SOURCES` is `['python-sync','seed','upgrade']` (`write-rule-change-set.ts:16`), `ui` cannot be written until the edit-screen plan. But the guard is a bet that plan will lean on, and the claim is untested for the CLI: `rules-sync-cli.test.ts` has no `ui` case (only `ensure-rules-current.test.ts:109-117`).
- Fix now (cheap): (a) add to `rules-sync-cli.test.ts` a case inserting a `ui` change set then `sync()` -> code 1 with `RULES_IMPORT_OVERWRITE_REFUSED`, DB untouched; (b) phase 08 dev-setup states: "after a change made in the app, both startup and rules:sync refuse; to take the Python copies over it use <X>"; (c) decide X now, recommended: `rules:sync --overwrite-app-changes`, which skips only the guard (`overwriteRefusal`), writes a `python-sync` change set with reason "Ghi đè thay đổi trong app" so history is kept, instead of `--force` rollback. Alternative: leave X to the edit-screen plan and say so in the phase-08 doc; then correct the implementer's claim wherever it was recorded.

### W2 (warning): default-source "never ./data" depends on the setup file having run in the same module registry
`default-rule-source.ts:12,24-25`: `testMode` is set only by `setDefaultRuleSourceForTests`. Two holes: (1) a test that does `vi.resetModules()` (2 files already: `ensure-rules-current.test.ts:61`, `scan-extra/constructor-url-env.test.ts`) and then imports the loader gets a fresh module with `testMode=false` -> `appSource()` -> Vi's live `./data/pdp-audit.db`; (2) any vitest config that omits `sharedOptions`. The plan rated "test hits real DB" impact High.
Fix: `if (!testMode && !process.env.VITEST) return appSource();` (Vitest sets `VITEST` in workers); then after a reset the factory is null -> the clear error, not the live DB. Add a test that `vi.resetModules()` + re-import throws.

### W3 (warning): `validate-before-write.ts` placeholder has no owner in phase 05 and its refusal path is untested
- Deviation (b) is acceptable in 04 (compile via old schemas is the right interim gate, and it keeps rules:check honest). But phase 05's text never mentions `lib/rules/import/validate-before-write.ts` or `blockingIssuesBeforeWrite` (grep: no hit in phase-05); its ownership list covers only `lib/rules/standard/*`. As written, nobody swaps in `validateRuleSet` and the cross-unit blocking never gates the write. Add to phase 05 steps/ownership: "replace the body of `lib/rules/import/validate-before-write.ts` (keep `blockingIssuesBeforeWrite(data): RuleIssue[]`, errors only)".
- No test exercises "importer OK, pre-write check blocks -> nothing written, RULES_STALE". Add one with `vi.mock('@/lib/rules/import/validate-before-write')` returning an error: expect `{ok:false}`/`failed`, `ruleTablesDump` unchanged. It survives the phase-05 swap.

### W4 (warning): deviation (c): `RULES_STALE` and `PROFILE_UNGROUPED` defined outside `rule-issue.ts`
`rule-issue.ts:42-72` is the single home for codes shared across phases (phase 03 added `RULES_EMPTY`, `RULES_NO_PRODUCT_TYPES`, etc. there). Phase 05's `issue-severity.ts` (stays after cutover) must key on both (phase-05 table lines for `RULES_STALE`, `PROFILE_UNGROUPED`); today it would import from `lib/rules/import/rules-import-status.ts` (pulls drizzle `meta` schema into the pure model layer) and `import-issues.ts`, and phase 09 deletes `lib/rules/import/**`. Move both constants to `rule-issue.ts` (and `RULES_IMPORT_OVERWRITE_REFUSED` with them if 07's banner will name it); re-export from the old modules or update the 4 import sites. Importer-only codes (`PYTHON_*`, `ANNOTATION_INVALID`, `COVER_INSIDE_CONFLICT`) may stay in `import-issues.ts`.

### W5 (warning): `EnsureRulesResult.blocked` has no Vi-facing message
`ensure-rules-current.ts:68` returns raw `RULE_SCHEMA_TOO_NEW` issues (English: "update the app"). Failures got Vietnamese blocks (`rulesImportBlock`); this one did not, and phase 06 spec only says "RULES_STALE/RULES_EMPTY -> banner Vietnamese". Vi would see English on a machine with a DB written by a newer build (restore-from-newer-backup case). Either add a third Vietnamese block code or state in phase 06 that `blocked` maps to the same `RULES_STALE` message with the issue line as the technical line. Contract for 06: `failed.block` -> `rulesImportBlockIssue(block)` (exported, used in the test), `blocked.issues` -> as is.

### W6 (warning): manual `IMPORTER_VERSION` is the only guard for "running rules == tested rules"
`importer-version.ts:4`, `rules-import-fingerprint.ts:25`. Forgetting the bump after a change in `lib/rules/import/**` or `lib/rules/standard/**` leaves Vi's DB on the old import until a copy or annotation changes. Mechanical mitigation: add `JSON.stringify(CURRENT_SCHEMA_VERSION)` to the fingerprint text (free, catches schema bumps). The importer-logic part stays a reviewer-checklist item (add to phase 08 dev-setup "when you change lib/rules/import: bump IMPORTER_VERSION").

### W7 (warning, low): unbounded failure message and swallowed secondary error
`ensure-rules-current.ts:75` joins every error issue into `meta.rules_import_error` and the banner's technical line; a broken file can give 100+ lines. Cap at ~10 issues + "and N more". `:56-58` swallows the DB error that made recording fail, with a comment but no trace in the returned `technical`; append `String(err)` to the block message so the developer sees why recording failed.

### W8 (warning, low): sticky transient failures
Any thrown error (SQLITE_BUSY after 5 s, EBUSY/EPERM from Windows antivirus on a YAML at start, disk full) is recorded and then blocks checking for that fingerprint until a new build or `rules:sync` (`:72-73`). The plan chose this ("lỗi ghi đĩa" listed), and `rules:sync` is the recovery, so not a defect. Cheap softening if wanted: do not record (return `failed`, `importerRan:true`) when `err.code` is `SQLITE_BUSY*`, `EBUSY`, `EPERM`, `EACCES`; next process start retries. Decide with the owner; otherwise leave.

## 4. rules:sync / rules:export CLI

- Never writes Python: only `readFileSync`/`existsSync` on the Python folder (`copy-python-rule-files.ts:20-27`). Test strength good: hash + mtime + file list before/after on a folder that really changes (CRLF + changed price), plus `chmod -R a-w` success on non-root POSIX (`rules-sync-never-writes-python.test.ts`). Runs on Windows (the chmod case is skipped there).
- Target DB: `getDbHandle()` = `PDP_DATA_DIR` or `./data` = the app DB (`sync-rules-from-python-cli.ts:21`, header comment line 3 says so; `rules-export-cli.ts:25` same). In tests: in-process tests inject a `:memory:` handle; the real-CLI test sets `PDP_DATA_DIR` to a temp dir and asserts an untouched empty dir on exit 2 (`rules-sync-cli.test.ts:99,118-121`). Explicit enough in code; two improvements: S3, S4.
- Exit codes: 0 synced / "No rule changes"; 1 importer/pre-write/DB refused or upgrade blocked or thrown; 2 usage or missing Python file, DB never opened (tested). `finally closeDb()`. Actor = `PDP_RULES_ACTOR` else OS user (`sync-rules-from-python.ts:34-42`), reason `Đồng bộ từ Python`, `source_ref` = sha of 9 copies (tested `:34-36`).
- Order is copy -> import, so a refused import leaves the copies and the pinned hashes already updated (documented in the exit-1 comment and printed "Import refused; the database was not changed"). Fine for a dev tool under git.

## 5. Rule file format: good

`format`/`format_version`/`scope` in `rule-file-format.ts`; `writeRuleFile` re-parses each unit with its schema (`write-rule-file.ts:25,31`), bytes depend only on model + passed header (tested twice-equal, header-first, slug order, 8 shared in order). `readRuleFile` never writes; refuses: not JSON, wrong format, `format_version` newer (`RULE_FILE_FORMAT_TOO_NEW`, nothing else read), strict header (unknown keys refused), duplicate unit, kind/unit mismatch, product-type slug != configuration, `full` without all 8 shared. Upgrade path is the SAME function as stored rows: `upgradePayload` (`read-rule-file.ts:62` vs `database-rule-source.ts:39`), which also zod-parses the result, so there is no divergence (v1 -> v2 test included). `scope: partial` read-only, never deletes (a later plan merges). `rules_version` reference only.

## 6. Vitest default source

Per-file lazy factory (`use-imported-rule-source.ts:12`), built once (`??=`), `collection-children` forced to `[]` (matches phase text), id `model:imported-python-copies`, setup in `sharedOptions` so `vitest.config.ts` and `vitest.required.ts` both get it. `ensureRulesCurrent` not called by setup. No import of `lib/db` in the module, so setup stays light. Suite impact measured above (setup 9% of tracked time on the full run; run ~56 ms only in files that load rules). Only gap: W2.

## 7. Deviations

- (a) `.env.example` `+PDP_RULES_ACTOR`: accept. The variable is introduced by 04's CLI, phase 06 edits the same file later and is sequential; phase 07's `odoo:ack-values` reuses it. Put one line in phase 06's `.env.example` step "keep the PDP_RULES_ACTOR line".
- (b) placeholder: accept with W3.
- (c) codes location: reject, see W4.
- (d) `getDefaultRuleSource(appSource)`: accept. Matches phase-06 text (DB source by default, model source under Vitest); keeps `lib/db` out of the setup import graph. Phase 06 passes `() => createDatabaseRuleSource(getDbHandle())`; its cache key `(source.id, version)` must not depend on object identity because a new source is built per call. Add W2 fix.
- (e) `RULES_SOURCE_OF_TRUTH` not created: accept. Plan ownership gives `issue-severity.ts` to 05 and phase 09 line 5 attributes the constant to 05; only phase-05 line 59 says "phase 04 sở hữu". Fix the text in phase-05 line 59 ("phase 05 creates it, phase 09 flips it"; also line 19 of phase 09 says phase 08 changes the value, 09 does it). No code change in 04.

## Contract fit for 05 / 06 / 09

- 05: needs `validateRuleSet` swapped into `blockingIssuesBeforeWrite` (W3); `RULES_STALE`, `PROFILE_UNGROUPED`, `RULES_EMPTY` codes must be importable without `lib/rules/import` (W4); `PROFILE_UNGROUPED` is emitted as a warning at importer time, so phase 05 can also compute it from the model (`group === 'ungrouped'`) and drop the dependency.
- 06: `ensureRulesCurrent(h, {projectRoot?, at?})` never throws, returns `current|imported|failed|blocked`. It reads `rules/`, `config/`, `rules-sync/` relative to `getProjectRoot()` = cwd, consistent with `docs/dev-setup.md:274` (not a standalone build). When 06 moves loaders to `lib/rules/legacy/`, `read-python-copies.ts:8-29` imports (`../rule-sets`, `../load-rule-file`, `../schemas-*`) and `tests/unit/rules/legacy-rule-files-ordered-dump.ts` move with them. The loaders cache by stat (`load-rule-file.ts`): fine for a once-per-process ensure. Displayed configuration order changes to slug order (section 1).
- 09: `importIntoDatabase` guard/transaction/fingerprint shape is what `ensureRulesSeeded` needs; `readRuleFile` and `writeRuleFile` exist and are deterministic. `RULES_IMPORT_OVERWRITE_REFUSED` will be dead after cutover; delete with `lib/rules/import/**`.

## Suggestions
- S1: Add one mutation test to the gate (swap two trademarks / two occasions in the model, expect the `dump` comparison to differ) so the order-sensitivity claim is itself tested.
- S2: Name the 4th micro-normalisation: the gate and `loadCheckRules` check treat "list key absent" and `[]` alike (`standard-equivalence.test.ts:47,82`). Harmless (`?? []` in `description.ts`), but say so in the test header or drop the `?? []`, since the real file has `cover_inside_extra: []`.
- S3: Print the database path in `rules:sync` and `rules:export` output (`DB: <getDbFilePath()>`); it is the live app DB by default.
- S4: `rules-sync-cli.test.ts:97-110` runs the real `rules:sync` with the checkout as project root (only a `PDP_DATA_DIR` override); safe today because the fake Python folder is byte-identical, but a test crash mid-write would touch checkout copies. Add a `PDP_PROJECT_ROOT`-style override (used by `getProjectRoot`) later, or run the CLI with `cwd` = a temp project (`temp.project()` already builds one; set `cwd`).
- S5: annotation notes hard-code facts of the Python comments ("$34 confirmed", "lookahead_days 90 confirmed", `annotations.yaml:111,116,146`). If Python changes the value, the stale note survives and the importer cannot tell. Accept (YAGNI), but mention in phase 08 dev-setup "when a price changes in Python, review its annotation".
- S6: Test atomicity of fingerprint + change set (make `writeMeta` throw once, expect no change set and old fingerprint). Code is right by inspection (`import-into-database.ts:68-75`).

## Done well
- One importer, three consumers, strict by default; every refusal says what to edit.
- Guard re-checked inside the write lock; no duplicated REBUILDABLE list.
- Gate compares order, not just equality; Map order preserved; `loadCheckRules` mirror verified against the real function.
- Tests assert exact message text, exact leaf paths, byte/mtime immutability of the Python folder, no retry by spy.
- Rule file upgrade path shares `upgradePayload`; writer deterministic by construction.

## Actions in order
1. W2 one-line `process.env.VITEST` guard + resetModules test.
2. W4 move `RULES_STALE`, `PROFILE_UNGROUPED` into `rule-issue.ts`.
3. W3 add pre-write refusal test; add `validate-before-write.ts` swap to phase-05 text; fix phase-05 line 59 / phase-09 line 19 ownership wording.
4. W1 add CLI `ui`-guard test; decide and document the override (phase 08 dev-setup); correct the "rules:sync makes it work again" claim.
5. W5 decide Vietnamese block for `blocked` (phase 06 text).
6. W6 add `CURRENT_SCHEMA_VERSION` to the fingerprint.
7. W7/W8, S1-S6 at the implementer's discretion.

## Numbers
- Type coverage: not measured; `tsc --noEmit` clean, no `any` seen in the new code (a few `as` casts in annotation and reader code, each at a parsed boundary).
- Test coverage: not measured (no coverage run); plan criteria all have a test. Missing: W1 CLI guard, W3 pre-write refusal, S6 atomicity.
- Lint findings: 0 (eslint on `lib/rules`, `scripts/rules-sync`, `scripts/rules-export-cli.ts`, `tests/helpers`, `tests/unit/rules`).
- Suite: rules 377/377 (10 s); `npm test` 4161 passed, 15 skipped, 0 failed (97 s).

## Still unresolved
- Which override the owner wants for "app edit vs Python copies" (W1): a `rules:sync` flag or the edit-screen plan.
- Whether transient failures (W8) should block checks until the next build.
- Whether the Rules/Settings screen should keep file order for configurations (slug order from phase 06) or sort explicitly; owner of phase 06/07 to confirm.
