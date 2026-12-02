# Review: phase 01 rule catalog (261201-1055-unified-rule-standard)

Verdict: **APPROVE** (0 critical; 3 warnings to apply before commit, all small YAML/plan edits, no structural rework).

## Scope
- Files: `lib/rules/catalog/{catalog-params,catalog-schema,validate-catalog,rule-applies-to}.ts`, `lib/rules/sources/yaml/read-catalog-yaml.ts`, `rules/catalog/{pre-check,price,name,description,season-image}.yaml` (37 rules), `lib/rules/rule-issue.ts` (diff: 5 CATALOG_* codes; the phase 03 codes in the same diff ignored), `tests/unit/rules/catalog-*.test.ts` (4).
- Read against: `lib/checks/**`, `lib/domain/check-items.ts`, `lib/matching/skip-list.ts`, `lib/views/{image-row,product-view}.ts`, spec 02/03/04, phase 01/05/07/08 text, review-log.
- Depth: full for the new files; every rule's outcomes walked branch by branch against the checker code.

## Measured
- `tsc --noEmit`: 0 errors. `eslint` on the 10 touched files: 0 findings.
- `vitest.required.ts tests/unit/rules/catalog-`: 4 files / 83 tests pass, with `large/check-results.jsonl` present (140,369 rows, 0 missing pairs).
- Skip check done by temporarily moving `tests/fixtures/golden/large` away: golden file then = 3 passed + 1 skipped, no error. Fixture restored (verified same path, 140,369 lines). No source file touched.
- Sizes: all TS < 200 lines (max `catalog-schema.ts` 76, tests max 161). `price.yaml` 299 lines (data, see S7).

## Critical
None.

## Warning

**W1. Phase 05 `PRICE_METHOD_RULE` ("exactly 1 active rule with `applies_to.price_method`") contradicts this catalog.** `price.yaml:52` (PRICE-MAIN-SINGLE-ITEM-PACK), `:66` (PRICE-MAIN-TITLE-VARIANT) and `:114` (PRICE-REF-FIXED) all carry `price_method: fixed`, so `fixed` has 3 active rules (10 `applies_to` price_method entries for 8 methods). The catalog validator only needs >=1 (`validate-catalog.ts:43`), so phase 01 is self-consistent, but phase 05 line 45 (`đúng 1 quy tắc active với applies_to.price_method`) would raise a false warning for every `fixed` profile, and `npm test` goes red by design. The `applies_to` on the two MAIN rules is correct to keep: `single_item`/`title_variants`/`manual_prices` exist only under `method: fixed` in `schemas-product-type-price.ts`, so a generic (no `applies_to`) rule would wrongly show on all 72 profiles.
Fix: reword phase 05 `PRICE_METHOD_RULE` to "exactly one active `PRICE-REF-*` rule with that price_method" (filter by id prefix, the same filter the new test uses at `catalog-reader-and-applies-to.test.ts:114`), and say in phase 01 that non-REF rules may share a method. Phase 07 view model needs the same filter if it lists "the price rule of a profile" (it only requires exactly-one PRICE-REF, fine).

**W2. Two outcome lines are not what the code does** (this text is shown to Vi, and phase 08 compares status sets both ways).
- `price.yaml:235` PRICE-REF-PACK MANUAL says "thành phần bundle không xác định". In `peer-mode.ts` `pack()`, unknown bundle components go to `modeCompare` (peer compare, extraNote "Bundle components unknown"), which gives PASS/FAIL/MANUAL by peer data; MANUAL only when the catalog index is missing, the peer group ties, or price is below and SKU not old (spec 02 §7 says exactly this). The same rule's PASS/FAIL lines already describe that path, so the file contradicts itself. Fix: drop "thành phần bundle" from the MANUAL line and add `Bundle chưa rõ thành phần mà chưa có danh mục hoặc nhóm hòa` instead. Real MANUAL-from-unknown remains for pack size and sub-type (`pack` returns MANUAL there), keep those.
- `price.yaml:264` PRICE-ODOO-MSRP SKIPPED omits two cases of spec 02 §9.1 row 1 that `msrpCheck` takes via `kind === 'pack' | 'mode'`: a fixed pack size of a `peer_mode` configuration, and a `single_item` configuration sold as a pack (`main-price.ts` returns kind `pack`). Fix: append "cỡ cố định của cấu hình peer_mode, hoặc cấu hình một món bán thành gói".

**W3. `UNUSED_SHARED_PARAM` (phase 05) will fire on 4 keys of `shared/seasons` that no rule names.** The catalog references 13 distinct `shared:` keys; every key of thresholds, title-keywords, naming, spelling, recipients is covered. `seasons` has `occasions` referenced (SEASON-GAP) but `lookahead_days`, `membership_max_age_hours`, `calendar_max_age_days`, `excluded` are not. Code reads the first three (`lib/season/panel.ts:53`, `refresh-season.ts:76`, `holidays.ts:74,108`) for page/refresh behavior, not for a checker, and phase 05 exempts only `odoo-columns` and `collection-children`. Fix in phase 05 text: exempt the whole `seasons` unit's refresh/lookahead keys, or add `shared:seasons.excluded` etc. to SEASON-GAP `params` (only if the gap row really depends on them: `grep` found no reader of `excluded` outside the schema/history files, so `excluded` may be dead and the warning is then correct). Decide before phase 05 starts.

**W4. Issue `unit` values outside the documented key space.** The header of `rule-issue.ts:5` lists `product-types/<slug>`, `shared/<name>`, `catalog/<ID>`. The reader and validator also emit `unit: 'catalog'` (set-level; `validate-catalog.ts:40,45,49`, `read-catalog-yaml.ts:60`), `catalog/<file>.yaml` (`read-catalog-yaml.ts:30`, contains a file name, which the plan says units must not) and `catalog/<file>.yaml[<i>]` (`:47`). Phase 07 groups issues "liên kết tới hồ sơ/quy tắc" by unit; `catalog/price.yaml` is syntactically a `catalog/<ID>` and would resolve to a missing rule. Phase 03 already introduced `WHOLE_RULES_UNIT = 'rules'` for this purpose.
Fix: add `WHOLE_CATALOG_UNIT = 'catalog'` next to it; file-level problems become `unit: 'catalog'`, `path: 'price.yaml'` (and `price.yaml[1]` for an entry without a readable id); document the three shapes in the header comment. Update `catalog-reader-and-applies-to.test.ts:62-72` expectations accordingly.

## Suggestion

- **S1. `CatalogRule.check_items` is `string[]`** (`catalog-schema.ts:40`), so callers cast (`validate-catalog.ts:39` `as readonly string[]`, test `as never`) and phase 07 needs a cast to index `ITEM_LABEL`. Use `z.custom<CheckItem>(isCheckItem, ...)` (keep the area/duplicate refinement); the casts disappear.
- **S2. Reader silently ignores `*.yml`** (`read-catalog-yaml.ts:58`). A developer adding `foo.yml` gets no rule and no error unless coverage happens to flag it. Add a `CATALOG_FILE_INVALID` issue for any non-`.yaml` regular file, or accept `.yml`.
- **S3. PRE-NOT-IN-ODOO anchors only `price/index.ts#check`** (`pre-check.yaml:44`) though 6 of its 10 items are decided in `naming/index.ts` (`NameChecker.check`) and `description.ts#coverInside`. Accepted deviation (one `code` per rule); add the others to `purpose` or a `note` in `decision`, so a rename of the naming branch is not invisible. Same for PRE-NOT-AUDITED (anchor is `isAuditSkipped`; description uses `isSkipConfiguration`).
- **S4. NAME-N7 purpose contradicts its own outcomes** (`name.yaml:100`): "chỉ sai thương hiệu hoặc sai nhân vật mới là lỗi", but a wrong character of the same brand is PASS (`license.ts` last branch, spec 03 §9 row 6). The text is copied from spec 03 §9 and the Vi note, so this is a spec wording problem. Phase 08 copies `purpose` into the spec verbatim: fix both at once, e.g. "chỉ nêu tên của thương hiệu khác mới là lỗi; cùng thương hiệu chấp nhận".
- **S5. Anchor test is loose.** `catalog-code-anchors.test.ts:13` matches `function X` / `const X` anywhere in the text (comments included) and the method form matches any line starting `X(` (a call statement passes). Acceptable for the stated goal (catches rename/move); noted so nobody reads it as proof the symbol is the real implementation.
- **S6. Test depends on a throwaway oracle.** `catalog-reader-and-applies-to.test.ts:9` imports `standard-model-from-legacy-files`, which phase 04 replaces and phase 09 retires with the Python copies. Add the re-pointing to the phase 04 todo (line 107 already names the helper).
- **S7. `price.yaml` 299 lines.** Data not code, within the plan's allowance. If it grows, split `price-steps.yaml` / `price-methods.yaml` (reader already globs; `order` unique per area still holds).
- **S8. Minor accuracy:** PRICE-MAIN-TITLE-VARIANT `params` lacks `shared:thresholds.old_sku_max` although its MANUAL line depends on SKU age (`price.yaml:59-72`, `fixed()` -> `outcome()`); PRICE-ODOO-MSRP lists `old_sku_max` which `msrpCheck` itself does not read (it inherits the reference from `price`). Harmless for phase 05 unless UNUSED/dangling logic is made per-rule.
- **S9. Exact-ID-list test** (`catalog-schema-and-validation.test.ts:140`) works as an ID registry (a deleted ID fails) but forces a test edit per new rule; fine, keep, but add a comment that removals must become `status: disabled` / `code: removed`, since nothing else enforces ID reservation.

## Deviations judged

| Deviation | Judgment |
|---|---|
| 5 CATALOG_* codes in `rule-issue.ts` | OK. File is phase 02-owned per plan ownership line; phase 03 edits it too in the same tree, so merge risk. Record in plan.md ownership. Add W4 constant. |
| >1 rule per method | Correct to the schema (see W1); fix phase 05 wording, not the catalog. |
| N5/D3 SKIPPED "spell checker unavailable" | Correct. `spelling-recipient.ts` and `description.ts#spelling` both return it (`spell === null`); the spec omission is a spec gap for phase 08. |
| Unreachable `No price method` omitted | Correct. Schema `discriminatedUnion` makes it unreachable; do not list a message nothing can produce. |
| Coarse PRE-* outcomes | Acceptable, see S3. Statuses and item sets match spec 02 §3, 03 §1 and code for all 4 PRE rules (checked each item). |
| Reader returns `{rules, issues}`, never throws | Good. Unreadable file, EISDIR, YAML syntax, non-list, empty, missing folder all covered by tests; bad rule does not hide the others. Sorting is deterministic (area index, order, id). |
| Extra test file | Fine. |
| "2 extra PRICE-REF rules" | Not found: there are exactly 8 PRICE-REF (= 8 methods) as the plan lists; the extras are the 2 `fixed`-scoped PRICE-MAIN rules (W1). |

## Accuracy walk (what I verified)
- All 37 rules: `check_items` and every outcome status against the checker branches. PRE-NOT-AUDITED 17 items, PRE-FLASH-SALE 5, PRE-NOT-IN-ODOO 10 (price MANUAL, name_pattern MANUAL, rest SKIPPED), PRE-FLASH-UNKNOWN 3: exact. NAME-N1..N9, DESC-D1..D3 exact (N1 has NO_REFERENCE/SKIPPED/PASS/FAIL; N6 SKIPPED/PASS/MANUAL/FAIL; N7 SKIPPED/PASS/FAIL/MANUAL). PRICE-ODOO-RETAIL/COMPARE exact (COMPARE never FAIL, asserted by test). PRICE-REF-NESTING PASS/FAIL only: correct. PRICE-SIGNALS, SEASON-GAP (`seasonGapRow` MANUAL), IMAGE-DESC (5 statuses incl. PENDING, `imageRowFrom`): exact.
- Params: every `shared:<unit>.<key>` resolves in `SHARED_UNIT_SCHEMAS` (the schema refuses otherwise; tests cover). `profile:*` sections exist. D3 `description_words` + `brand_words` matches `context.ts:132` (name whitelist is passed in). DESC-D2 `old_sku_max` is read from settings (`compile-description-and-shared.ts:27`), so `shared:thresholds.old_sku_max` is right.
- Decisions: spot-checked 10 `decided_by/decided_on/source` against `docs/business-rules/*.md` (Vi dates 11-12, 11-13, 11-27; wreath 5500 to 5000). All traceable.
- IDs: plan names kept 1:1; `^(PRE|PRICE|NAME|DESC|SEASON|IMAGE)-...` enforced with prefix-vs-area check. `PRICE-REF-PACK` / `PRICE-REF-PACK-SIZE` and `-VARIANTS` / `-VARIANT-KEYWORD` are close but unambiguous; do not rename now (IDs are the stable key).
- `applies_to` semantics (`rule-applies-to.ts`): matches plan; tested on real product types (not-audited gets exactly PRE-NOT-AUDITED; audited gets own PRICE-REF 1:1). Note: every audited profile also matches all ~30 generic rules, so phase 07 "quy tắc áp dụng" will be long per row; group by area or collapse (phase 07 concern).

## Contract fit for phases 05, 07, 08
- Phase 05 `CATALOG_PARAM_DANGLING`: `parseCatalogParam` / `sharedUnitKeys` are exported and give `{kind, unit, key}`; they check the **schema** only. Phase 05 must add a data-level check (is the key present in stored data; optional keys such as `thresholds.min_paragraph_words` may be absent) and decide whether absent-optional counts as dangling. Not decided anywhere; decide in phase 05.
- Phase 05 `PRICE_METHOD_RULE`: see W1. `UNUSED_SHARED_PARAM`: see W3.
- Phase 07 `/rules/catalog`: `shared:<unit>.<key>` parses to the unit+key needed for `#shared-<unit>--<key>` anchors; `ruleAppliesTo` is the single definition for the profile link. Both ready. Nothing in the YAML needs reshaping.
- Phase 08: statuses per rule are what the spec tables must equal; checked PRE-NOT-IN-ODOO, PRICE-COMPARE, PRICE-REF-NESTING, PRICE-ODOO-MSRP against the spec tables: sets equal. Apply W2 first, otherwise PRICE-REF-PACK / MSRP drift from §6.7 / §9.1 prose.

## Done well
- Schema + validator separation matches the plan; one `RuleIssue` shape with `unit`/`path`; `ruleIssuesFromZod` reused.
- Reader never throws and keeps good rules when one is bad; `YAML 1.2` date/`NO` trap has a test.
- Golden coverage: matcher self-test (positive and negative), sample-has-all-17-items guard, `skipIf` on the large fixture works (verified both ways).
- Honest scope: no `spec` field, no message copying, `disabled` tied to `code: removed`, ID/prefix/area consistency enforced.
- No invented rules, statuses or messages found; unreachable branch correctly left out.

## Actions in order
1. W2: edit `price.yaml:235` and `:264`.
2. W1: reword phase 05 `PRICE_METHOD_RULE` (PRICE-REF-* only); note in phase 01 text.
3. W3: decide `shared/seasons` keys (extend SEASON-GAP params or exempt) in phase 05 text.
4. W4: `WHOLE_CATALOG_UNIT`, file-level issues to `unit: 'catalog'` + path; header comment; update test.
5. S1, S2, S4 (together with phase 08 purpose copy), then the rest as convenient.

## Numbers
- Type coverage: no `any`; 3 casts (`as readonly string[]`, `as never` in tests, `as z.ZodObject`) all from S1/zod shape access. `tsc` clean.
- Test coverage: 83 tests in 4 files, all branches of schema/validator/reader/applies_to hit; golden pairs 0 missing (sample and large).
- Lint findings: 0.

## Still unresolved
- Whether absent optional shared keys count as dangling params (phase 05).
- Whether `seasons.excluded` and the refresh/lookahead keys are meant to be rule-referenced (W3).
- Whether non-`PRICE-REF` rules may share a price method officially (W1 wording; needs the controller's call, the review recommends yes).

**Status:** DONE_WITH_CONCERNS
**Summary:** Phase 01 matches the checker code on all 37 rules except two outcome lines (PRICE-REF-PACK MANUAL, PRICE-ODOO-MSRP SKIPPED); typecheck, lint, 83 tests and the large-fixture skip path all pass. Verdict APPROVE with warnings W1-W4 to apply.
**Concerns/Blockers:** W1 (phase 05 "exactly 1 rule per method" vs 3 `fixed` rules), W2 (two inaccurate outcome lines), W3 (4 `seasons` keys would be flagged unused), W4 (issue unit shapes outside the documented key space). None block commit of phase 01 itself except W2.

```json
{ "score": 8, "criticalCount": 0, "decision": "SEALED",
  "acceptanceCovered": ["every AUTO_CHECK_ITEM has an active rule (validator + test)", "37 rules, plan IDs 1:1, prefix-area-consistent", "params resolve to real keys of SHARED_UNIT_SCHEMAS", "applies_to 8 PRICE-REF = 8 methods, PRE-NOT-AUDITED = audited:false", "golden (check_item,status) coverage: sample 0 missing, large 0 missing, clean skip when large absent", "reader never throws, returns {rules, issues}", "typecheck and lint clean"],
  "regressionChecked": ["runtime untouched (no lib/checks change)", "rule-issue.ts diff limited to new constants", "phase 05 PRICE_METHOD_RULE / UNUSED_SHARED_PARAM / CATALOG_PARAM_DANGLING fit", "phase 07 catalog page and applies_to links", "phase 08 status-set equality"],
  "contractStatus": "OK", "refuted": [], "unproven": [], "reachableRegressions": [],
  "findings": [
    { "severity": "Warning", "category": "Contract", "location": "rules/catalog/price.yaml:52", "summary": "fixed method has 3 active applies_to rules; phase 05 PRICE_METHOD_RULE says exactly 1 (restrict to PRICE-REF-*)", "disposition": "Accept" },
    { "severity": "Warning", "category": "Accuracy", "location": "rules/catalog/price.yaml:235", "summary": "PRICE-REF-PACK MANUAL lists unknown bundle components; code goes to peer compare", "disposition": "Accept" },
    { "severity": "Warning", "category": "Accuracy", "location": "rules/catalog/price.yaml:264", "summary": "PRICE-ODOO-MSRP SKIPPED omits peer_mode fixed size and single_item sold as pack", "disposition": "Accept" },
    { "severity": "Warning", "category": "Contract", "location": "rules/catalog/season-image.yaml:10", "summary": "4 shared/seasons keys unreferenced; phase 05 UNUSED_SHARED_PARAM will warn", "disposition": "Accept" },
    { "severity": "Warning", "category": "Contract", "location": "lib/rules/sources/yaml/read-catalog-yaml.ts:30", "summary": "issue units 'catalog', 'catalog/<file>.yaml', 'catalog/<file>[i]' outside documented unit key space; add WHOLE_CATALOG_UNIT", "disposition": "Accept" },
    { "severity": "Suggestion", "category": "Types", "location": "lib/rules/catalog/catalog-schema.ts:40", "summary": "check_items typed string[]; use z.custom<CheckItem>", "disposition": "Accept" },
    { "severity": "Suggestion", "category": "Robustness", "location": "lib/rules/sources/yaml/read-catalog-yaml.ts:58", "summary": "*.yml files silently ignored", "disposition": "Accept" },
    { "severity": "Suggestion", "category": "Accuracy", "location": "rules/catalog/name.yaml:100", "summary": "NAME-N7 purpose says wrong character is an error; code and outcomes accept same-brand characters", "disposition": "Accept" }
  ] }
```
