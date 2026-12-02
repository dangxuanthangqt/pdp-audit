# Red-team: plan 261201-1055-unified-rule-standard

Scope: plan.md + phase-01..08 vs code in `pdp-audit-web` (lib/rules, lib/checks, tests/unit/rules, tests/parity, scripts, docs). Read-only. No plan/code edited.
Counts: 4 critical, 12 warning, 5 suggestion. Plan claims checked: 21 (17 true, 4 wrong/incomplete, listed below).

## Claims verified TRUE (so they can be trusted)
- 72 retail configs = 72 naming configs, no only-in-one-file (`rules/retail_prices.yaml`, `naming_rules.yaml`, parsed with `yaml`). No slug collisions under the plan's `kebab()` rule.
- Anchors: `&sentiment` 16, `&pack` 9, `&bundle` 3 (`naming_rules.yaml:89,107,118`), `&advent` (`retail_prices.yaml:159`).
- Description lists (4) are only used via `.includes` (`lib/checks/description.ts:61,62,105,112,118`) → set comparison is sound. All names in them exist in the 72 configs.
- `naming/index.ts:58` builds a Map by name; `own(c.retail, cfg)` (`main-price.ts:78`, `peer-bundle.ts:85`) is a lookup; no `Object.keys/entries` over retail in `lib/checks/price` → key-order normalisation #1 is sound TODAY.
- `peer-mode.ts:100` `packs.find(configuration && size && (subtype undefined || ===))` → grouping packs by configuration is order-safe within a config; `PACK_KEY_OVERLAP` rule (no-subtype before subtype shadows) is correct.
- `rules/*.yaml` + `config/settings.yaml` are byte-identical to `../lovepop-pdp-audit` today (`cmp`), pinned by `copied-files-sha256.json`.
- Job gate message and exit code 2 exist (`lib/jobs/job-deps.ts:35`, `cli-runner.ts:63`). Deviations list ends at 15 → "mục 16" is right. Golden sample = 1887 lines. `SKIP_CONFIGURATIONS` = 6, all present in retail (`method: skip`) and naming (`rule: skip`). `nav-sidebar` `isActivePath` already handles nested `/rules/...`.

## CRITICAL

### C1. New profile schema cannot hold real data; converter (strict) fails on first run
Evidence: `rules/naming_rules.yaml:122` `Assorted Pack: { rule: pass_all }` and `:60` `Loooooong Card … note: "Which size is correct…"`. `lib/rules/schemas-naming.ts` keeps both (`rule` enum `pass_all|skip`, `note`). Phase 02 `name?` = `patterns | pattern_set` only; `audited:false` is the sole generator of `rule: skip`. No place for `pass_all` or `name.note`. Phase 02 says "đối chiếu dữ liệu thật" only for price shapes. Phase 03 converter exits 1 on unknown shape, so phase 03 cannot finish as written. Also `description_rules` `old_sku_max` presence semantics (`context.ts:58` `'old_sku_max' in desc`) must stay "absent", unstated.
Fix: add to phase 02 schema `name: {patterns|pattern_set|rule: pass_all, note?}`; add a survey step "enumerate every key/shape/value of the 4 Python files + 2 config and map each to a profile field" with the table committed in the phase file BEFORE schema code (price shape table exists in my run: 13 `prices+single_item`, 18 `prices`, 5 `variants`, 1 `nesting`, 2 `wreath_age+variants`, 2+1 `mode`, 5 `by_pack_size`, 2 `by_variant_keyword`, 12 `pack`, 6 `skip`, 3 `prices+title_variants`, 1 `manual_prices+prices+title_variants`, 1 `prices+single_item+title_variants`). Add fixture cases for `pass_all` and `note`. Require compile output to be re-parsed with the legacy schemas (`RetailPricesFile` etc.) inside the gate, so a shape the checker would reject is caught at the source.

### C2. Phase 05 test/consumer inventory is wrong; "loader keeps signature" is self-contradictory
Evidence:
- `loadAllRules(overrides: Partial<RuleFilePaths>)` keyed by the 9 file names is used by `tests/unit/rules/load-all-rules.test.ts:26,39,49` and `tests/unit/ui/app-error.test.ts:36` (not in phase 05 list) with a legacy-shaped fixture `tests/unit/rules/bad-rules/retail_prices.yaml` asserting legacy key paths (`configurations["Lovepop Card"].prices: Unrecognized key`). After the switch there is no per-file path for retail/naming; plan defines no replacement override mechanism.
- `loadRetailPricesFile(file = RULE_FILES.retailPrices)` etc. "giữ chữ ký" (phase 05) but the parameter is a path to a legacy-format file; the compiled loaders have no file.
- Missed: `tests/unit/pages/real-loaders.test.ts:133-146` (copies `rules/`+`config/` dirs, appends to `config/settings.yaml`, expects "nine shipped files"), `tests/unit/pages/pages-render-direct.test.ts:56` (label `Nội dung rules/retail_prices.yaml`), `tests/unit/views-extra/read-models.test.ts:102`, `tests/unit/jobs-extra/job-handlers.test.ts:31`, `job-api-routes.test.ts:86` (strings only), `components/features/shared/rule-status.tsx`, `components/features/settings/{load-settings.ts,settings-view.tsx:65}` (hint "config/settings.yaml, chỉ đọc" turns false once settings.yaml is deleted).
- `RuleFileError.file`/`DataStatus.rules[].name` use `path.basename` (`lib/views/data-status.ts`, `app/api/rules/route.ts` `BY_NAME`): 72+ profile files give ~85 rows in the dashboard status panel and ambiguous basenames; plan only mentions the route key.
Fix: phase 05 must (a) define `loadAllRules({ rulesDir?, configDir? })` (directory override) and a standard-format bad-rules fixture, (b) list the files above, (c) drop "giữ chữ ký" for per-file loaders: keep zero-arg compiled loaders, delete the path param, (d) collapse DataStatus rules to one row per group (catalog, product-types, shared, config) with error lines kept per file.

### C3. Rollback of phase 05/08 silently restores STALE rules
Evidence: phase 05 rollback = `git revert` "khôi phục 6 file (bytes = snapshot)". The revert restores the bytes as of the phase-05 commit. Between 05 and cutover Vi keeps editing Python and dev runs `rules:sync` (updates only snapshot + generated profiles). After a revert the legacy loader reads files that are older than the snapshot → app checks with old prices, parity vs Python drifts, no test notices (sha test would be re-pinned to old hashes). Same for phase 08 ("giữ commit sync cuối").
Fix: keep the 6 legacy files in place until phase 08 (see S1: they ARE the snapshot), and make `rules:sync` write them (or make rollback = `rules:sync --legacy`). Add a rollback test: legacy loader on current files == compile(standard) (the equivalence gate, kept in `npm test` until cutover).

### C4. `compare:python` "0 differences" acceptance is vacuous as written
Evidence: phase 05 criterion 5 "chạy `npm run compare:python` sau một lần check trong app". `scripts/compare-with-python.ts` compares stored status rows of both DBs per collection; the app DB only holds results for collections checked in the app, produced by whichever rules were live when checked. One check of one collection leaves everything else stale (pre-switch) → 0 differences proves nothing about the new loader. Also no baseline: parity and compare must be recorded RED/GREEN on the pre-switch tree first, else a pre-existing diff (Vi edited Python rules since last sync) is blamed on the refactor.
Fix: criterion = "re-check ALL collections in the app DB after switch (`cli check` per collection or `PARITY_PYTHON_DB` run), then compare:python"; add step 0 "record parity + compare + rules:check on the unmodified tree"; if live Python rules ≠ snapshot, stop and sync first.

## WARNING

### W1. Equivalence gate: what it does and does not prove
- Ambiguity: phase 03 Architecture says `compile(convert(snapshot))` vs `legacyLoad(snapshot)`. If compile reads the in-memory converter output, YAML emit/parse bugs (quoting of `™ ®`, strings `null|true|~`, `12_day`, `{n}-Pack`, flow-style pairs) are invisible until parity. Require the gate to load the COMMITTED `rules/**` through `loadRuleFile` (real parse), plus a sync test committed == convert(snapshot). Then chain is closed.
- Key order: sound today (verified above), but `trademarks` (`trademark-format.ts:26,46`) and `title_edge_cases` are order-sensitive (reason/rule_text join order, first-match). They are compared exactly in the plan - correct; say so explicitly and add a test that profile emit keeps `trademarks` as an ordered mapping.
- Map: empty `{}` (`intKeyed` preprocess in `schemas-price.ts:18`) vs empty Map; compile must omit empty lists or emit `new Map()`; `toStrictEqual` on `Map`+frozen is fine (mutators defined non-enumerable in `deep-freeze.ts`).
- `toStrictEqual` does catch `undefined` vs absent: good; compile must never write `license: undefined`.
- Number/null parsing: both sides use `parseRuleYaml` (YAML 1.2 core), so `13` vs `13.0` loss is identical on both sides and cannot be seen by the gate (documented known loss in `load-rule-file.ts`). Only the real Python JSON dump (`python-parsed-rules.json`) covers it; keep that test on the snapshot AND on compile(standard) as phase 05 says, but do not delete it in phase 08 step 3 without replacement.
- Normalisation #2 (`packs` group by configuration) is sound; do not add normalisation #1 for `naming` if S2 is taken (no need).
- Gate is deleted in phase 08; after cutover compile has no regression net except parity. State this.

### W2. Null-label defaults assert business meaning Python never stated per entry
`retail_prices.yaml` header: null = "no such version exists" (retail default `not-sold` OK). `bundle_prices.yaml` header: null = "no reference… Vi can provide". But `bundle_prices.yaml:38,44,46` `non_license: null` beside a licensed price (Flower Buds) is likely "not sold", labelled `unknown`. Worse: when Vi later adds a new `null` in Python the converter silently applies the default and the Rules page then shows "Không bán bản này"/"cần Vi" as fact. Fix: default label `unlabeled` (compiles to null, UI shows "chưa phân loại", warning `NULL_PRICE_UNLABELED`); only annotation-set labels are `not-sold|unknown`. Open Q4 already hints at this risk; make it structural.

### W3. Annotation overlay drift (mid-run Python edits)
- Annotation keys are slugs + key paths (`null_labels{<path>}`, packs by name). Vi renaming a pack/config, or reordering a list, hard-fails the converter (plan intends) and blocks `rules:sync` until the overlay is hand-fixed: every Python edit becomes a 2-file dev task.
- New configuration in Python: `group` is required in the profile but comes only from annotations; plan does not say what happens (error? default `ungrouped`?). Needs a defined default + warning.
- `pattern_sets` come from annotations (name → config list): `pythonize()` rebuilds objects, so YAML alias identity is lost; a new config using `*sentiment` in Python becomes inline patterns → `NAME_PATTERN_OVERLAP` warnings forever.
- `rules:check` only compares snapshot-derived output; annotation drift is detected only when the snapshot changes. Add a check "every annotation key resolves" independent of snapshot churn (cheap, in `rules:check`).

### W4. Information regression: YAML comments are business knowledge
~120 comment lines + ~22 "Vi 2026-…/confirmed by Vi" notes across the 6 files; e.g. `naming_rules.yaml:52-53` ("generic form … subtype unknown → price MANUAL"). `components/features/rules-reports/load-rules.ts:36` says comments are part of the rule documentation. Plan seeds ~25 decisions by hand and the Rules page `/rules/files` then shows regenerated YAML without them; legacy files are deleted from the app. Fix: keep legacy files viewable (read-only "Nguồn Python" tab) until cutover, and have the 06 page link each profile to its source file; or emit comments as `notes` mechanically (line-preceding comment block per key) - tolerable since annotations are manual anyway.

### W5. Phase 01 message-template catalog duplicates ~90 `checkResult` strings in YAML
Evidence: 90 `checkResult(` calls in `lib/checks`; reasons are composed (`"; "` joins, suffix `FLASH_UNKNOWN`). The catalog holds a second copy of every message as regex-like templates; test is two-way with `UNOBSERVED_OK` (a list in a TEST file). Sample golden (1887 rows) will not hit rare branches; large set exists only locally (gitignored) → dev red / CI green split. Every wording fix in code now needs a catalog edit (drift magnet) and the business standard "add a rule" leaks into editing a test file. "Logic stays in code" is violated in spirit.
Simpler: catalog = id, check_item, order, purpose, params, outcome STATUSES + one-line `when`, spec anchor, code anchor, decision. Test: every (check_item,status) pair in golden is covered by ≥1 active rule outcome; every rule's outcome statuses are possible in code (anchor exists). Drops `message-template-match.ts`, `UNOBSERVED_OK`, ~2h.

### W6. `params` reference DSL undefined, phase 01 writes against it blind
`profile:price.prices`, `shared:thresholds.old_sku_max`, `config:seasons.yaml`: phase 01 writes ~40 entries "chỉ kiểm cú pháp"; phase 04 `CATALOG_PARAM_DANGLING` needs resolution semantics (does `profile:price.prices` mean "any profile has it"? "all audited"? method-specific?). `UNUSED_SHARED_PARAM` depends on it. Define in phase 02 (before 01 content is written) or drop `profile:` params and keep only `shared:`/`config:`.

### W7. Phase 04 error severities can block every job on a legitimate Python edit
Errors from `validateStandardRules` become `RuleFileError` → every scan/check/worker job refused (`job-deps.ts`). Python tolerates all of these (e.g. extra pack with same size, shadowed pack). During the parallel run a Vi edit + `rules:sync` can make the app refuse all checks while Python works. Restrict `error` to things that make the loader ambiguous or crash (DUPLICATE_CONFIGURATION cannot occur - `uniqueKeys: true`; SLUG_MISMATCH, UNKNOWN_PATTERN_SET, dangling params are structural), make `PACK_KEY_OVERLAP`, `CARD_BOUQUET_DUPLICATE`, `SKIP_LIST_MISMATCH` warnings until cutover. `UNKNOWN_VARIANT_KEY` uses a hard-coded `KNOWN_VARIANT_KEYS` duplicate of `variant.ts` and is validated only against golden; unobserved keys pass silently. `CONFIGURATION_WITHOUT_PROFILE` needs DB: fine as UI-only but then it is not "validation at load" as the owner asked.

### W8. Phase 03 first-run order of operations has a baseline hole
Phase 03 step 1 copies 6 files to the snapshot and asserts sha equals `copied-files-sha256.json`; but `MANIFEST.json` (sha256 per file + date) duplicates `copied-files-sha256.json` (same 6 hashes). Two pinned manifests = two things to keep in sync. Reuse the existing JSON (narrowed in 05).

### W9. Windows/OS determinism (Vi runs Windows: `Start PDP Audit.bat`, dev-setup "Windows: still to verify")
- `readdir(rules/product-types)` order: sort explicitly by code-unit (not locale); phase 02 says "tên file đã sắp" but not how; `comparePyStr` exists (`data-status.ts`).
- Live compare snapshot↔Python by sha: if the Python folder has CRLF (edited in Notepad/git autocrlf) bytes differ from the LF snapshot; the existing test has the same weakness but plan adds `\r\n→\n` only for `rules:check`. Normalise EOL on both sides for the live check or snapshot raw bytes without `eol=lf` (`.gitattributes` `rules-sync/**` forces LF and would then rewrite them).
- Error `file` uses `\\` on Windows (`ruleFileKey`); new `listRuleFiles()` keys must go through it.

### W10. Phase 05 performance/caching claim is unproven and conflicts with per-call usage
`loadAllRules()` is called on every page render, enqueue and job; `loadCheckRules()` (`context.ts`) calls the per-file loaders directly. New design: stat ~85 files + directory signature + recompile on change. "Cache by whole-file signature" means ~85 `statSync` per call (fine) but recompile of 72 profiles on any one edit and `readdir` per call; criterion 7 (<300 ms / <20 ms) is "ghi số", not a pass/fail gate and machine dependent. Make it a pass/fail ratio test (cached call does zero reads) instead.

### W11. File ownership / ordering
- `tests/fixtures/rules-standard/**` created by 02 and extended by 04; `package.json` edited by 02, 03, 08; `.gitattributes` by 03, 05, 08. Sequential, so OK, but 01∥02 both add to `tests/unit/rules/` (distinct filenames, OK). State "single commit per phase, rebase before next".
- Phase 04 needs `RuleIssue` from 01, so 04 must not start until 01 types merge; plan has this. But catalog (01) is written before profile/shared schema (02) exist (see W6).
- Phase 06 ∥ 07: 07's `spec-mentions-catalog-ids` test reads catalog; fine.
- Phase 05 header "P1" while plan frontmatter says P2.
- Phase 06 builds `/rules` pages on `loadAllRules()` while 05 changes `RuleSet`; 06 depends on 05 view-model fields (`standard`, `issues`) - state dependency on 05 output types.

### W12. Done criteria not mechanically testable / missing tests
- No test that `rules:sync` never writes into the Python folder except a `fs.writeFileSync` spy (phase 03 Security): the CLI can also `copyFileSync`/`rmSync`/`createWriteStream`; use a read-only guard: run CLI with Python dir chmod a-w in the test, or mock the whole `node:fs` write surface.
- No test for "adding a profile file / deleting one is picked up without restart" (directory signature) beyond phase 05 prose; add to `rule-cache-and-freeze.test.ts`.
- No test that all 72 profiles render on the Rules page / `notFound()` for unknown slug beyond one; no test for the catalog-id ↔ spec reverse direction (listed only one way: spec ids ⊆ catalog plus "and vice versa" - say both).
- Phase 07 success "người không phải dev đọc 06 trả lời được…" is review-by-owner (acceptable, name the reviewer + date).

## SUGGESTIONS

### S1. The "snapshot" is a duplicate of files that already exist
`rules/*.yaml` and `config/settings.yaml`, `recipient_aliases.yaml` are byte copies of Python, hash-pinned, `.gitattributes` LF (`cmp` equal today). Phase 03 copies them to `rules-sync/python-snapshot/` and phase 05 deletes the originals ("bytes y hệt nằm trong snapshot"). Just leave them where they are (or `git mv` to `rules-sync/` once) until phase 08. Removes: MANIFEST duplication, deletion + rollback hazard (C3), `rule-files-load.test.ts` rewrite, `python-parsed-rules.json` re-pointing, data-status churn for legacy names. Saves ~2h.

### S2. Simpler design that still meets the owner's goal: one-time conversion + permanent equivalence test
Do not make generated files the runtime source via converter+annotations+emitter+idempotent+sync tests (phases 03 and 08, ≈8.5h, ~25 files, all deleted at cutover). Instead: (1) a throwaway script converts once; result is hand-owned `rules/product-types/*`, `shared/*`, decisions written directly in profiles; (2) permanent test `compile(standard) deep-equals legacyLoad(legacy files)` (the existing copied files), skipped never (files are in repo); (3) the existing live-Python sha test keeps flagging Python edits; the dev then edits the one profile by hand and the equivalence test shows exactly which field differs. Losses: no auto-regeneration (Python rule edits are a few per month: 2026-11-12/13/27 in the comments), no `GENERATED` header concept, no annotation overlay. Gains: no overlay drift (W3), no emitter determinism problems, no cutover switch (phase 08 shrinks to "delete legacy + equivalence test"), no "do not edit by hand" rule that blocks Vi's review comments on the Rules page. If the owner insists on one-way converter, keep it but do S1, W2, W3 fixes.

### S3. Defer JSON Schema generation (`rules/schema/*.schema.json`, `rules:schema`, drift test)
Editor hints are nice, not in the owner's goal (common standard, validation at load, read-only page). Zod errors at load already name file + key path. Adds script, 4 generated files, drift test, `z.toJSONSchema` limitations (phase 02 risk row). Do it after the standard is accepted.

### S4. Rules page: 5 routes + ~10 components for read-only data is more than asked
`/rules`, `/rules/types/[slug]`, `/rules/catalog`, `/rules/catalog/[id]`, `/rules/files`, plus tabs, price block, null-label. Proportionate cut: `/rules` (types table with in-row expand showing price/names/description/decisions), `/rules/catalog` (table with anchors `#PRICE-ODOO-MSRP`), `/rules/files` (existing viewer). Keeps the owner's "by type / by rule ID / raw" views at ~3h less, and 2 fewer a11y URLs.

### S5. Expected-warning list: 72 profiles without `decisions` will flood
`RULE_WITHOUT_DECISION` fires for almost every profile on day one; `EXPECTED_WARNINGS` "kèm lý do từng dòng" becomes ~70 lines of noise. Make it a count-only informational line in the UI, or apply only to profiles changed after the cutover date (git-less: `decisions` required when `on` ≥ cutover).

## Does spec 06 become a true "common rule standard"? (focus 6)
Partly. Good: three layers explained, per-task tables (add/change/remove), validation codes in business words. Gaps:
1. Two hand-maintained descriptions of each rule (catalog YAML `purpose/outcomes` and spec 02-04 prose); sync test checks only that ID sets match, not content. Pick one owner: spec prose generated from/linked to catalog, or catalog holds only id + spec anchor (W5).
2. Adding a RULE (not data) still needs code + golden + parity + a `UNOBSERVED_OK` edit in a test file; the 06 table can only honestly say "ghi vào catalog + nhờ lập trình viên". Say that data-only edits (price, pattern, threshold, whitelist) are the self-service part.
3. "Xoá quy tắc" = `status: disabled` but validator forces everything present in code to be `active` and anchors must exist; deletion path (code removed, anchor gone) is undefined.
4. During parallel run the standard says "edit Python, dev syncs" - Vi cannot follow 06 for editing yet; the doc must have two clearly separated modes (before/after cutover), and phase 07 says this (§8) but 06 §1-§5 tables are written for the post-cutover state.
5. `docs/spec/` untracked in git (confirmed `?? docs/spec/`), so the "standard" has no history; resolve open Q1 before phase 07, not inside it.

## Actions in order
1. Fix schema gap + shape survey (C1) before phase 02 starts; add the survey table to phase 02.
2. Replace phase 05 test/consumer list and override mechanism (C2); adopt S1 (do not delete legacy files until 08), which also fixes C3.
3. Rewrite phase 05 acceptance (C4): baseline first, re-check all collections.
4. Decide scope: S2 vs one-way converter; if converter stays apply W2, W3, W8, W1 (committed-file gate).
5. Simplify phase 01 (W5) and define params DSL (W6).
6. Downgrade phase 04 error severities until cutover (W7).
7. Cut/defer S3, S4; address W9, W10, W12 test gaps.

## Unresolved
- Does the owner want Vi to edit the app's profile files before cutover? Plan says no (generated); open Q4 and W4 depend on it.
- Does `compare:python` in the real run re-check all collections? Needs the operator's procedure.
- Is "Light-Up Bouquet" / Tri-Fold style config names with hyphens fine for slugs? Verified no collisions today, rule untested for future `&` vs `and` clash.
- Large golden (1651) exists only on some machines: which machine is the acceptance machine for phase 01/05?

**Status:** DONE_WITH_CONCERNS
