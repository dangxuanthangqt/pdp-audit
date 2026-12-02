# Second review: plan 261201-1055-unified-rule-standard (revised)

Scope: plan.md + phase-01..08 vs red-team report vs code in `pdp-audit-web`. Read-only; nothing edited, no network, no commit. Survey numbers re-measured with the `yaml` package (scratchpad script).

**Verdict: READY AFTER SMALL FIXES.** 0 critical, 12 warnings, 7 suggestions. All 21 red-team findings are reflected in the phase files (none is table-only), but the revision left holes of its own: a catalog example that fails the plan's own gate, an undefined profile-to-rule-ID link that phase 06 relies on, incomplete consumer inventory in phase 05, a phase 05 done-criterion that cannot pass, and a baseline procedure with three reproducibility gaps. Each fix is a text edit to the plan; none needs a redesign.

## 1. Red-team findings marked "accepted": really in the phases?

| # | In phase files? | Notes |
|---|---|---|
| C1 | Yes | Survey table in phase 02 matches data (72 retail = 72 naming; shapes 13/18/3/1/1, 5, 2, 20 `method`-only = 12 pack + 6 skip + 2 mode, 1 nesting, 1 mode+fixed_by_pack_size, 5, 2; naming 64/1/7 = 1 pass_all + 6 skip; 15 packs = 12 + 3 subtype; 14 bundles; 62 recipients, 0 null; 174/103 whitelists). Re-parse through legacy schemas is in phase 02 and the phase 03 gate. Half-done part: W-10 below (`cover_inside_extra: []`). |
| C2 | Mostly | Directory override, bad-rules-standard fixture, zero-arg accessors, group rows in DataStatus, route key all present. Missed consumers: W-4. |
| C3 | Yes | Legacy copies stay until 08 and are synced; rollback text of 05 and 08 is now true. |
| C4 | Yes, with gaps | Step 0 baseline + criterion 5 exist. Reproducibility gaps: W-6. |
| W1 | Yes | Gate loads committed files via `loadRuleFile`; `trademarks`/`title_edge_cases` compared in order. Half: 08 deletes the ruamel parity test (W-11). |
| W2 | Yes (as redirected) | Default `unknown`, only annotations set `not-sold`. See S-5 for annotation volume. |
| W3 | Yes | Anchor-derived pattern sets, annotation keyed by config name / (size, subtype), `ungrouped`, guided errors, `rules:check` resolves annotations. |
| W4 | Yes (different mechanism) | `--seed-notes` + Python copies viewable at `/rules/files`. See S-1 (seeding is the weakest part). |
| W5 | Yes | No message strings in catalog; (check_item, status) coverage. Example bug: W-2. |
| W6 | Yes | DSL in phase 01, three prefixes, validated in 04. |
| W7 | Yes | 5 blocking codes in 04, rest warnings until 08; 08 promotes exactly 3 (matches 04 table and 07 text). |
| W8 | Yes | No MANIFEST; reuses `copied-files-sha256.json`. |
| W9 | Yes | `comparePyStr` sort, CRLF to LF on copy and on live compare, `ruleFileKey`. |
| W10 | Yes | Spy test + add/remove profile test. Cache design itself unspecified: W-7. |
| W11 | Yes | One commit per phase (07 plans two, trivial), P2 everywhere, 06 depends on 05 types. |
| W12 | Yes | chmod read-only test, directory add/delete test, both-direction ID test (07 step 4a). 404-slug test is moot after S4. |
| S1-S5 | Yes | S2 rejection justified by owner decision; S3 deferred (08 step 7); S4 = 3 routes; S5 = count only. |

## 2. Findings

### Critical
None.

### Warning

**W-1. Phase 06 needs a profile-to-rule-ID link that no phase defines.**
Evidence: phase 06 Requirements, `/rules` row detail: "mã quy tắc áp dụng (liên kết `/rules/catalog#<ID>`)" and e2e step "theo liên kết `PRICE-REF-PACK`". Phase 01 catalog schema has `check_items`, `params`, `outcomes`, `code`, `spec` but no field saying which `price.method` a `PRICE-REF-*` rule serves; phase 04 validates nothing about it.
Plan change: phase 01 Requirements add to PRICE-REF-* entries `applies_to: { price_method: <fixed|variants|by_pack_size|by_variant_keyword|wreath_age|nesting|pack|peer_mode> }` (8 methods = 8 PRICE-REF ids, already 1:1); phase 04 adds a check "each method used by a profile has exactly one active rule"; phase 06 view model derives the links from it. Or cut the "applicable rules" column.

**W-2. Phase 01 catalog example fails the plan's own coverage gate.**
Evidence: example `PRICE-ODOO-MSRP` lists outcomes PASS/FAIL/SKIPPED only. `tests/fixtures/golden/check-results-sample.jsonl` contains `odoo_msrp:MANUAL` x2 (measured: PASS 96, SKIPPED 11, FAIL 2, MANUAL 2), and spec `docs/spec/02-kiem-tra-gia.md` §9.1 row 3 documents MANUAL. Phase 01 step 4 would report the pair missing; phase 07 test (b) checks only catalog statuses are in the spec, so the reverse mismatch is not caught either.
Plan change: add `{ status: MANUAL, when: Giá gốc Odoo thiếu }` to the example; add Implementation Step 1 line "derive outcomes from the spec tables of docs/spec/02-04, not from memory"; in phase 07 test (b) also assert every status named in the spec section's result table appears in `outcomes`.

**W-3. Phase 02 depends on phase 01 although the plan says 01 || 02.**
Evidence: phase 02 Architecture: "`load-standard-rules.ts` (catalog + readdir hồ sơ + shared...) → `StandardRules`". The catalog loader is a phase 01 file. Phase 03's gate also goes through `load-standard-rules`.
Plan change: phase 02 `load-standard-rules.ts` loads profiles + shared only; the catalog is composed in phase 04 (`validateStandardRules(standard, catalog)` already takes both) and phase 05 (`RuleSet.standard`). Update phase 02 Architecture line.

**W-4. Phase 05 inventory still misses consumers; phase 06 breaks one more.**
Evidence (all current code):
- `lib/scan/bubbles.ts:15,49` uses `RULE_FILES.collectionChildren`; phase 05 replaces `RULE_FILES` yet lists `lib/scan/*` as "không đổi".
- `tests/unit/pages/pages-render-direct.test.ts:52-58`: `getAllByText('Hợp lệ')).toHaveLength(9)` and the `retail_prices.yaml` label; phase 05 lists only the label (line 56). Phase 06 then moves `RulesViewer` to `/rules/files`, so the test breaks a second time and is not in phase 06's file list.
- `tests/unit/pages/pages-render-direct.test.ts:87-96` appends to `config/settings.yaml` and expects the Sources page banner; after 05 `settings.yaml` is not read by `loadAllRules`, so no error appears. Not in the table (only `real-loaders.test.ts:133-146` is).
- `tests/unit/views-extra/read-models.test.ts:95-103` also asserts by basename `settings.yaml`, `seasons.yaml` (and `retail_prices.yaml`); the group rows change the names.
Plan change: phase 05 table add four rows for the above (point the breakage cases at `rules/shared/thresholds.yaml`; count assertion becomes the new file list); phase 06 Related Code Files add `tests/unit/pages/pages-render-direct.test.ts` (Rules case now targets `/rules/files` render).

**W-5. Phase 05 criterion 9 cannot pass as written.**
Evidence: `grep -rn "RULE_FILES\|retail_prices.yaml\|naming_rules.yaml" app lib components worker` matches comments that stay forever: `lib/checks/naming/index.ts:2`, `lib/checks/naming/spelling-recipient.ts:15`, `lib/rules/load-rule-file.ts:3`, `lib/rules/schemas-price.ts:1,81`, `lib/rules/schemas-naming.ts:1` (schemas are "giữ mãi").
Plan change: criterion 9 becomes `grep -rn "RULE_FILES" app lib components worker` expecting only the definition in `lib/rules/rule-sets.ts` and its 3-config users, and keep `RULE_FILES` reduced to the 3 config files (also fixes W-4 bubbles). Legacy paths live in `LEGACY_RULE_COPIES`.

**W-6. Phase 05 baseline is not reproducible, and its coverage is narrower than claimed.**
Evidence:
- (a) `lib/scan/check-collection.ts:36-39`: `check` skips products where `isDone(...)`, so Done products keep stale stored rows. `compare:python` after the re-check proves nothing for them. The plan says "kiểm lại MỌI collection" as if full.
- (b) `../lovepop-pdp-audit/data/` holds `audit.db-wal`/`-shm`: the Python DB is live. Step 0(c) and criterion 5 run `compare:python` at two different times against whatever `audit.db` is then; D0 can differ for reasons unrelated to the refactor.
- (c) Step 0(c) "chép DB app vào thư mục tạm B": `data/pdp-audit.db` also has `-wal`/`-shm`; a bare file copy can lose recent rows.
Plan change: step 0(c) copy the app DB with `npm run db:backup` (or copy db + wal + shm), freeze a copy of the Python DB once, and pass `--python <frozen copy>` in both compare runs; add one sentence "Done products are not re-checked; D0 compares non-Done rows only (parity-full covers the rest)". Keep the step: it is the only end-to-end check through `loadAllRules`.

**W-7. Compile-result cache is required by an existing test but not designed.**
Evidence: `tests/unit/rules/rule-cache-and-freeze.test.ts:43` asserts `loadBundlePrices()` `toBe` itself (identity) and frozen. Phase 05 step 1 only says "chữ ký thư mục"; success criterion 7 only checks no `readFileSync` on the 2nd call. Per-call recompile of 72 profiles would break identity and run on every page render/job.
Plan change: phase 05 Architecture add: module-level cache of the compiled `RuleSet`, key = sorted list of (path, mtime, ctime, ino, size) for catalog + product-types + shared + 3 config (+ readdir result); return the same frozen object while the key is equal; test identity, invalidation on edit, on add file, on delete file.

**W-8. `rules:sync` copies 6 files, but the pinned live test covers 9 YAML.**
Evidence: `tests/unit/rules/rule-files-load.test.ts:37-45` compares every `.yaml` in `copied-files-sha256.json` (including `config/seasons.yaml`, `odoo_columns.yaml`, `collection_children.yaml`) with the live Python original. Phase 03 sync overwrites 6 only. A Python edit to `seasons.yaml` turns the live test red and the documented fix (`rules:sync`) does not fix it.
Plan change: phase 03 `rules:sync` copies all 9 YAML (3 pass-through, no convert) and updates the 9 hashes; docs 07 dev-setup says the same.

**W-9. Phase 03 criteria/ownership details do not hold together.**
- Idempotency criterion `rules:convert && rules:convert && git status --porcelain rules` cannot tell first-run changes from second-run changes (the first run already differs from HEAD). Use `rules:convert; git add -A rules; rules:convert; git diff --exit-code rules`, or just `rules:check` exit 0.
- `lib/rules/legacy/load-legacy-rule-files.ts` is created in phase 03 but described "tách từ `rule-sets.ts` ở phase 05", and is not in plan.md ownership. The path-taking loaders already exist in `rule-sets.ts` today; phase 03 can import them as they are, phase 05 moves them.
- plan.md ownership globs miss files the phases create: phase 02 `price-token.ts`, `product-type-slug.ts` do not match `{schemas,compile,load}-*`; phase 04 `configurations-without-profile.ts` and the `ISSUE_SEVERITY` / `RULES_SOURCE_OF_TRUTH` constant have no named file though phase 08 edits it.
- plan.md "01-04 chỉ thêm file" is false: phase 03 edits `package.json` and `rule-files-load.test.ts`.
Plan change: edit those lines; name the file for the severity table (suggest `lib/rules/standard/issue-severity.ts`, owned by 04).

**W-10. Present-but-empty list `cover_inside_extra: []` is unspecified.**
Evidence: `rules/description_rules.yaml:24` `cover_inside_extra: []`; schema `lib/rules/schemas-description.ts` makes it optional; the gate uses `toStrictEqual`, which distinguishes `[]` from absent. Phase 02 says "danh sách rỗng → bỏ khoá" (written for int-keyed maps) and gives profile `cover_inside` no member mapping to `cover_inside_extra` (values `auto|exempt|old_exempt|front|required`; the file key is `front_required`, the profile value `front`).
Plan change: phase 02 add the mapping table (`exempt`->`cover_inside_exempt`, `old_exempt`->`cover_inside_old_exempt`, `front`->`front_required`, `required`->`cover_inside_extra`) and "compile always emits the four description lists, empty as `[]`"; add a fixture row.

**W-11. Phase 08 deletes the only external ground truth for number parsing.**
Evidence: phase 08 step 5 removes the ruamel part of `rule-files-load.test.ts`; `python-parsed-rules.json` is a static file and needs no Python. The new compiled golden is `canonical-rule-dump(compile(standard))`, self-referential, so a `13`/`13.0` loss (`lib/rules/load-rule-file.ts` header) would no longer be visible. Red-team W1 already warned.
Plan change: phase 08 step 5 keeps the `python-parsed-rules.json` comparison, now against compile(standard), and keeps the file + `dump-python-parsed-rules.py`.

**W-12. After a real `rules:sync`, the golden/parity gates will go red with no procedure.**
Evidence: `tests/fixtures/golden/check-results-sample.jsonl` and `large/check-results.jsonl` were exported from Python at the original rules. If Python changes a price and the dev syncs, outputs change legitimately; `npm test` (sample parity) and `test:parity` fail; phase 05 criterion 4 demands an empty `allowed-diffs.yaml`; neither phase 03 nor 07 says how to refresh the golden (before this plan the sha test simply refused the edit).
Plan change: phase 07 dev-setup / cutover text and phase 03 "Máy dev" paragraph: state the order "sync -> expect golden diffs in changed configs -> re-export golden from Python (read-only) in a separate commit". If that is out of scope, say sync is only allowed together with a golden refresh.

### Suggestion

**S-1. Cut `--seed-notes` (phase 03).** Comment extraction via `commentBefore`/`comment` on ~128 comment lines (20 are "Vi 20xx") is the fiddliest converter part and duplicates what `/rules/files` "Nguồn Python" already shows. Copy the ~20 dated decisions by hand into annotations. Saves about 1h and removes a YAML-comment-API risk.

**S-2. Trim phase 04 warnings.** `TITLE_KEYWORD_SHADOWED`, `NAME_PATTERN_OVERLAP`, `MISSING_LICENSE_KEY`, `UNUSED_SHARED_PARAM`, `UNKNOWN_VARIANT_KEY` (needs a hard-coded `KNOWN_VARIANT_KEYS` copy of `variant.ts` plus `variant-keys-known.test.ts`) are informational noise next to `EXPECTED_WARNINGS`. Keep cross-file reference and structural checks (the owner's goal). Saves about 1h and one duplicate-of-code constant.

**S-3. Drop the `spec:` anchor field.** The anchor must be reproduced with a GitHub-style slugger over Vietnamese headings (`#91-odoo_msrp-giá-gốc-...`) in the test; phase 07 already requires the ID in the heading, so the test can find the heading containing the ID instead.

**S-4. Effort looks optimistic.** Phase 01: about 42 catalog entries (4 PRE, ~24 PRICE, 9 NAME, 3 DESC, 2) + schema + loader + validator + 3 tests in 3h. Phase 07: rewrite 06, edit 02-04 at ~42 headings, README, dev-setup, cutover, new test in 4.5h. Suggest 4h and 5.5h (total ~36.5h) or state they are lower bounds.

**S-5. Annotation volume for `not_sold`.** About 50 null cells in retail (license 24, variants 11, by_pack_size 7, by_variant_keyword 2, title_variants 5, non_license 1) plus 26 in bundles are default `unknown`; marking `not-sold` per key path is long. Allow a per-config wildcard (`not_sold: [price.prices.license]` already is per-config; add `*` for variants) or accept most staying `unknown`.

**S-6. Phase 07: say what stays in 06.** Current `docs/spec/06-mo-rong-quy-tac.md` has §2 template, §3 ten principles, §4 process, §5 open questions. The new outline (items 1-9) lists the template and the 3 open questions but not §3/§4. Add "giữ nguyên §3, §4 hiện có, đổi số mục".

**S-7. Phase 01 validator list lacks the disabled/removed invariant.** Key Insights say `disabled` <=> `code: removed`, active must anchor, but the Architecture validator list omits it. Add: `disabled` requires `code: removed`; `active` forbids it.

## 3. Consistency check

- Efforts: 3 + 5 + 6 + 3.5 + 6.5 + 4 + 4.5 + 2 = 34.5h; plan.md frontmatter, table and each phase header agree.
- Dependencies, commands (`rules:sync|convert|check|golden`), file names, owner decisions (disabled = record-only; post-cutover cleanups in a separate plan) agree across plan.md, 01, 07, 08. 04's 5 blocking codes and 08's 3 promoted codes agree with 07 item 6. Phase 05 says P2, matching frontmatter. Deviation "mục 16" is right (last is 15). The cutover-checklist "Step 6" exists.
- Collisions: sequential phases touching `package.json`, `rule-files-load.test.ts`, `docs/**` (05 and 08 write docs while plan.md gives `docs/**` to 07) are fine under "one commit per phase, rebase". Only W-3 (02 needs 01) is a real ordering break; W-9 lists ownership glob gaps.
- plan.md "Done" lists spec 06 and cutover-independent items, but phase 08 is gated on the port cutover: the plan cannot be marked done. State "plan closes at 07; 08 is a gated follow-up".

## 4. Claims about current code (spot-checks)

True: `rule-sets.ts` loaders take a path and `RULE_FILES` has 9 entries; `loadAllRules(overrides: Partial<RuleFilePaths>)`; `load-all-rules.test.ts:26,39,49`, `app-error.test.ts:36` use the old override; `loadCheckRules` uses `'old_sku_max' in desc`; `copied-files-sha256.json` pins the 6 + 3 YAML (+ docs) and `.gitattributes` `rules/**`/`config/**` already force LF (covers new subfolders); the 6 copies are byte-equal to the Python originals today (`cmp`); `readdir('rules')` in the "covers every YAML" test is non-recursive so new subfolders do not break it before 05; `lib/domain/skip-configurations.ts` has the 6 names; `msrpCheck` exists in `lib/checks/price/odoo-cross.ts`; `AUTO_CHECK_ITEMS`, `ITEMS` exist in `lib/domain/check-items.ts`; `data-status.ts` keys by `path.basename` and `ruleFileKey`; `compare-with-python.ts` compares stored rows only and reads the Python DB through a private copy (no write); `cli check` does no fetching; `vitest.required.ts` already includes `tests/unit/rules`, `tests/unit/pages`, `tests/parity`; `docs/spec/` is untracked (`?? docs/spec/`).
Wrong or incomplete: W-4 items, W-5 grep, W-10, W-6(a).

## 5. Executability of done-criteria

Concrete and able to fail: phase 01/02/04 vitest globs; 03 `rules:check` exit codes and the edit-one-char test; 03 chmod-based no-write test (on Windows `chmod` is weak, but the test asserts unchanged content so a write still fails it); 05 steps 1-8; 08 criteria.
Cannot fail or cannot pass as written: 03 idempotency one-liner (W-9), 05 criterion 9 (W-5), 05 criterion 5 given W-6, 06 "đo LCP nếu > 1 s" (no threshold test; acceptable, it is advisory), 07 owner-reads-06 (names reviewer + date: fine, human gate).
Rollback per phase: real for 01-04 (new files only; except 03's edits to `package.json`/`rule-files-load.test.ts`, covered by `git revert`), 05 and 08 (legacy copies kept and synced), 06/07 (revert commit).
Phase 05 baseline without touching Python or lovepop.com: yes, after W-6 fixes (`check` = no fetch; compare uses a private copy; app DB copy only).

## 6. Over-engineering left

Removable without hurting the owner's goal: S-1 (seed-notes, about 1h), S-2 (five low-value warning codes + duplicate constant, about 1h), S-3 (`spec:` anchor slugger). Everything else (annotations, emitter, equivalence gate, 3 routes) is justified by the owner's one-way-sync decision and the red-team findings.

## 7. Missing for "adding/editing/removing rules follows one standard"

- Data rules: covered (profile/shared tables, add/edit/delete, `decisions`).
- Rule (logic) changes: covered by table rows "Thêm / Sửa / Ngừng quy tắc" with dev column; missing row "Thêm cách tính giá mới" (a 9th `price.method` needs code + catalog + schema): add to the 07 table.
- Spec 06 as a business-level standard: yes in design (three layers, modes A/B, add/edit/delete, validation in business words, no function names, `decisions`), subject to S-6 so §3/§4 survive. Residual gap by design: check results do not carry the catalog rule ID, so a reviewer cannot jump from a FAIL row to the rule ID; state it in 07 "Câu hỏi mở" (changing it would alter the result shape, out of scope here).

## Actions in order
1. W-4, W-5 (+ keep `RULE_FILES` for 3 config): fix phase 05 inventory and criterion 9.
2. W-1: define method-to-rule link (phase 01/04/06) or drop the column.
3. W-2, W-10, S-7: correct phase 01 example and phase 02 description mapping.
4. W-6, W-7: fix baseline procedure and specify compile cache.
5. W-3, W-9, W-8: ordering/ownership/sync scope text.
6. W-12, W-11: golden-refresh procedure after sync; keep ruamel comparison in 08.
7. Apply S-1..S-6 as the owner prefers.

## Numbers
Type coverage / test coverage: n/a (plan review). Lint findings: n/a. Claims checked against code: 27 (22 true, 5 wrong or incomplete).

## Still unresolved
- How Vi's Python edits reach the dev Mac copy (the live-compare assumes `../lovepop-pdp-audit` next to the checkout).
- Whether golden refresh after sync (W-12) is in scope of this plan or a separate dev procedure.
- Which machine is the acceptance machine for large golden (plan.md says Mac dev; confirm it is the same one that holds a frozen Python DB copy for W-6).

**Status:** DONE_WITH_CONCERNS
