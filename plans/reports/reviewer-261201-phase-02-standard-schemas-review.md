# Review: phase 02 (standard schemas + compiler), uncommitted

Plan: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-1055-unified-rule-standard/phase-02-standard-schemas-and-compiler.md` (+ plan.md, review-log.md; phases 03/04/05/06/07 skimmed for contract fit).

## Review Summary

### Scope
- Files: `lib/rules/{rule-issue,decision-schema}.ts`; `lib/rules/standard/*` (11); `lib/rules/schema-upgrades/*` (3); 4 test files + 2 test helpers; fixture `tests/fixtures/rules-standard/minimal/**` (9 expected-legacy YAML + 2 model YAML).
- Lines: about 2,050 (all code files < 200; biggest test 183).
- Depth: full read of every file, plus scouting of real `rules/*.yaml`, `config/*.yaml` and every consumer of the compiled objects.
- Ran: phase-02 tests 101/101 green; `tsc --noEmit` clean; `eslint .` clean; full `vitest.required.ts` 3911 pass / 12 fail. The 12 failures are all `tests/unit/ui/app-shell.test.ts` and come from the uncommitted shell edits (`app/layout.tsx`, `components/shell/nav-sidebar.tsx`, new `theme-toggle.tsx`). They are not phase 02, and plan.md forbids touching those files, so they must stay out of the phase-02 commit.
- Runtime files touched by phase 02: none. `git status` shows only new files under `lib/rules/{standard,schema-upgrades}`, `rule-issue.ts`, `decision-schema.ts`, tests, fixtures. Existing `lib/rules/*` loaders/schemas are byte-unchanged.

### Assessment
Solid. The compiler reproduces the real rules: `compileStandardRules(standardModelFromLegacyFiles())` is compared with the real loaders on the real 72 configurations, order-sensitively for Maps, `trademarks`, `title_edge_cases`, whitelists, seasons, children, odoo columns. Re-parse with the old schemas, deep-freeze, no input mutation, and the always-4 cover lists are all correct and tested. No Critical issue. The shape of the stored v1 model is mostly right. Two of the flagged decisions (c: `trademarks`, and `recipients` which is the same case) should change NOW because they are cheap today and need an upgrade step later. Several smaller items should also be fixed before phases 03/05/06 build on these types.

Verdict: DONE_WITH_CONCERNS (nothing blocks the commit; fix W1-W3 first, they change stored shape).

### Judgement of the implementer's decisions (a)-(g)

| # | Decision | Verdict |
|---|---|---|
| a | word item = `string` or `{value, decision}` (decision required in object form) | **Accept.** Matches plan line 48. One canonical spelling per value. Phase 03 diff must key `[=value]` by `textValue()` for both forms (adding a decision to a word turns string into object: that must read as one change at `[=word]`, not remove+add). |
| b | recipient = `{words, decision?}` | **Accept the shape**, but see W1 (the container). `words: null` kept, required key, correct. |
| c | `pattern_sets`, `trademarks` as ordered JSON object maps | **`pattern_sets`: accept** (lookup by anchor name, order never reaches output; names are identifiers). **`trademarks`: change now** to a keyed list. **`recipients` (same container problem): change now.** Details in W1. |
| d | `notes` = list of strings | **Accept.** Plain prose, not compiled. Same for `odoo-columns.notes`. |
| e | `related`, `UNIT_SCHEMA_INVALID`, `StandardRuleCompileError`, `compiled/<file>` | **Accept**, with two contract fixes (W4, W5). |
| f | `decision?` on price, name, description, odoo columns, parents | **Accept.** Plan line 48 says "every unit and every editable item"; compiler strips them by construction (`licensePrices()` copies only the two keys; `wordList`/`optionalKey` pick fields). Test proves no `decision` text in output. |
| g | test-only converter | **Accept**, keep until phase 04's gate lands (see S3). It throws on unknown shapes, and the shape-survey test (`standard-schemas.test.ts`) pins the 14 retail + 4 naming combinations. |

### Critical
None.

### High (warning level: fix before phase 03 stores v1)

**W1. `trademarks` and `recipients` as object maps weaken three plan decisions.** `lib/rules/standard/schemas-shared.ts:55` (`trademarks: z.record(z.string(), TextItem)`), `:69` (`recipients: z.record(...)`).
1. Order is semantic for trademarks: `lib/checks/naming/trademark-format.ts:26,46` iterates `Object.entries` and builds the reason text (`problems.join('; ')`, `Required: a, b`) in that order, so order is visible in parity output. Plan (controller 2): "list order is semantic; reorder = one whole-list change in history". A key-based deep diff of a JSON object does not see a key reorder, so a trademark reorder would change check text, bump nothing, and leave no history line. As a keyed list, W3 applies for free.
2. Path grammar (phase 03 W4/`formatRulePath`): brackets escape `.` `/` etc., but map keys are bare segments joined by `.`. `recipients` keys are free Odoo text (`x_taxonomy_recipient`); today `Teacher/professor`, `Boss/Supervisor` are fine, but one `Dr. Who` makes `recipients.Dr. Who.words[=x]` unparseable. A keyed list gives `recipients[recipient=Dr. Who].words[=x]`, already inside the grammar.
3. Integer-like keys: JS puts them first, JSON round trip included. Checked all real keys (72 configurations, 11 trademarks, 62 recipients, 30 occasions, 25 columns, variants, by_variant_keyword): none is integer-like, none collides on slug, none is non-NFC. So no bug today, but nothing in the schema stops `"2024"` being typed later, and `z.record(z.string(), ...)` also accepts the empty key (`trademarks: {"": ""}` becomes a regex that matches at every position).
Fix (small now, an upgrade step later):
```ts
// schemas-shared.ts
trademarks: z.array(z.strictObject({ word: z.string().min(1), form: z.string().min(1), decision })).optional(),   // natural key: word
recipients: z.array(z.strictObject({ recipient: z.string().min(1), words: words.nullable(), decision })).optional(), // natural key: recipient
```
`compileNamingRules`/`compileRecipientAliases`: `uniqueKeyed(...)` then `Object.fromEntries` (same pattern as occasions); `standard-model-from-legacy-files.ts` and the two fixture files change accordingly; phase 03 key table gains `trademarks[word=…]`, `recipients[recipient=…]`. Keep `pattern_sets`, `variants`, `by_variant_keyword` as maps (identifier-like keys, order not semantic) but give their keys a shared guard so the failure mode cannot appear:
```ts
const MapKey = z.string().min(1).refine((k) => !/^(0|[1-9]\d*)$/.test(k), 'a key may not be a plain number (JSON reorders those)');
z.record(MapKey, ...)
```
Alternative if you keep the maps: add a per-path "ordered map" rule in the phase 03 diff (compare `Object.keys` order, report the whole map) and bracket-quote map keys in `formatRulePath`. More special cases than the keyed list; not recommended.

**W2. Compiler has no per-file entry points; phase 06 needs them.** `compile-standard-rules.ts:67-96`. Phase 06 says `loadSeasonsConfig()/loadOdooColumns()/loadCollectionChildren()` read only their own unit and a bad product type must not break them (added-scope W2, job-isolation tests). Today the only public entry is `compileStandardRules(wholeModel)`, and `reparse`+`deepFreeze` are private, so one bad hồ sơ makes seasons unreachable. `compileSeasons/compileOdooColumns/compileCollectionChildren` exist but skip re-parse and freeze. Fix now: export `compileSeasonsFile(unit)`, `compileOdooColumnsFile(unit)`, `compileCollectionChildrenFile(unit)` (each = compile + `reparse` + `deepFreeze`, return `{value}|{issues}`), and make `compileStandardRules` call them. Phase 06 then reuses, not reimplements.

**W3. Slug function deviates from the plan and the slug is permanent.** `product-type-slug.ts:14-21`. Plan line 46: lower-case, `&`→`and`, drop other non-alphanumerics. Code adds `normalize('NFKD')` + strip combining marks. NFKD is a compatibility fold: `™`→`TM`, `²`→`2`, `ﬁ`→`fi`, so `Pop-Up™ Card` becomes `pop-uptm-card`; non-Latin letters (e.g. `Đ`, CJK) vanish. Real configurations are all ASCII (checked), so zero impact today, but the slug becomes the unit key, the UNIQUE column (phase 03) and history paths; changing it later is a data migration. Fix: use `NFD` (accent fold only, `™` just drops) or drop normalisation per plan; add the chosen behaviour for `™ ® ² Đ 北` to the slug test; record it in the plan line 46. Also pin the real 72 slugs as a snapshot (the test only checks 72 distinct values).

### Medium

**W4. Two codes for one fault; compile-time duplicate keys have no validator code.** `compile-keyed-entries.ts:8,26-44` emits `COMPILED_SHAPE_INVALID` for duplicate configuration/slug, occasion, parent, column, pack size, manual price. Phase 05 lists `DUPLICATE_CONFIGURATION`, `SEASON_DUPLICATE_OCCASION`, `CHILDREN_DUPLICATE_PARENT`, `ODOO_COLUMN_DUPLICATE_FIELD` for the same faults and has nothing for `by_pack_size`/`fixed_by_pack_size`/`manual_prices` duplicates. Fix: let `uniqueKeyed` take the code (`at.code`), define the codes in `rule-issue.ts` next to `UNKNOWN_PATTERN_SET`, and add one `PRICE_DUPLICATE_KEY` row to phase 05 so `validateUnitChange` and the compiler agree. Also have phase 05 reuse `uniqueKeyed` instead of a second duplicate scan.

**W5. `compiled/<file>` is not a unit key.** `compile-standard-rules.ts:67` reports re-parse failures under `unit: 'compiled/retailPrices'`. Phase 05 filters by `unit`/`related`; phase 07 links `unit` to a page anchor. Fine as a last-resort backstop, but document in `RuleIssue` header that `compiled/*` is a fourth prefix and that consumers must not try to resolve it; zod paths here are un-bracketed (`configurations.Lovepop Card.prices...`), so a key with `.` is ambiguous. Low blast radius because phase 05 catches the same faults first.

**W6. `LegacyRuleFiles` is a copy of `RuleSet`, not tied to it.** `compile-standard-rules.ts:33-45` says "same keys and value types as `RuleSet`" but nothing enforces it. Phase 06 swaps the loader for this compiler: if one is edited alone, the checker's types drift silently. Fix: `export type LegacyRuleFiles = RuleSet;` (import type from `load-all-rules.ts`; both are type-only and phase 06 keeps `RuleSet`), or a one-line `satisfies`/mutual-assignability type test.

**W7. Cover/Inside enum is a lossy view of 4 independent lists; overlap is not guarded explicitly.** `schemas-product-type.ts:11-21`. `lib/checks/description.ts:61-62,105-118` evaluates the lists in a fixed order, so a configuration in two lists has order-dependent behaviour. The model allows one value, the oracle silently takes the first list (`standard-model-from-legacy-files.ts:109`). Real data has no overlap (checked: lists 5/1/1/0, no config twice) and the compare test would fail if one appeared, but with a confusing diff. Fix: in the oracle throw when a configuration is in more than one list (same style as "packs on method X"), and tell phase 04's importer to do the same.

### Low

- **S1.** `schemas-shared.ts` holds `StandardRuleData` (the whole model) next to the shared units; name/location is misleading. Move it to `standard-rule-data.ts` when 03 imports it.
- **S2.** Word lists accept duplicate values and `"a"` plus `{value:"a", decision}` together. Phase 05 `DUPLICATE_LIST_VALUE` covers it; make sure it compares by `textValue()`.
- **S3.** Keep `standard-model-from-legacy-files.ts` until phase 04's gate is green, then delete or keep only as an independent cross-check; two oracles that map the same way can share a blind spot (it already mirrors the compiler's interpretation of `by_pack_size`, packs and bundles).
- **S4.** `inSlugOrder` keeps the first of two product types with the same slug. A new Odoo configuration that collides (`Pop Up Card` vs `Pop-Up Card`) fails the whole compile (RULES_STALE in phase 06). Real data collision-free; plan 04 should say what the importer does (suggest: error naming both configurations, as the compiler already does).
- **S5.** Comment `schemas-shared.ts:54` "ordered" and the plan's survey ("trademarks (map có thứ tự)") disagree with the diff design; update the plan line when W1 is applied.
- **S6.** `ProductType` allows `audited: true` with neither `price` nor `name` (compiles to nothing for that configuration). Matches plan (`NO_PRICE_RULE`/`NO_NAME_RULE` are phase 05 warnings); fine.

### Edge Cases Turned Up (scouting pass)
- Integer-like keys: none in any real map (listed above). Real integer keys exist only in `by_pack_size`/`fixed_by_pack_size`/`manual_prices` (36,12 / 3,8,9 / 1,5,15 / 4 / 12 / 5), which the model turns into ordered lists and the compiler into `Map<number,…>` in list order; test asserts `[36, 12]`.
- zod strict objects emit keys in schema order, so key-order assertions on objects are weak by nature (old and new both normalised); the order that matters (records, Maps, arrays) is asserted properly by `dump()`.
- Configuration order: compiler sorts by slug; the only consumers read by lookup (`naming/index.ts:49`, `peer-mode.ts:100` `find` by configuration+size+subtype, `description.ts` `includes`). Order inside one configuration is preserved. Safe; matches plan W9; the real-data test states the normalisation explicitly.
- `cover_inside_extra` is empty in real data and the 4 lists are always emitted (`compile-description-and-shared.ts:30-37`); tested for empty model and for `auto` only.
- `old_sku_max` is never written into description rules (tested with `'old_sku_max' in`), keeping `loadCheckRules` behaviour.
- Absent vs `null`: price `null` → `unknown`/`not-sold` → `null`; absent `license` stays absent (Little Blooms case in fixture); `exclude_keywords: null` vs absent, `label: null` vs absent, `children: null`, recipient `words: null` all round-trip.
- Empty integer-keyed list → key dropped (plan line 33). A legacy YAML `{}` (empty Map) would not round trip, plan states real data has none.
- JSON round trip of the model is not tested although the model is "the stored JSON shape". Cheap test to add: `JSON.parse(JSON.stringify(model))` → `parseStandardRuleData` → compile equals the original compile, for both the fixture and the real-file model. It would have caught nothing today but pins the integer-key and `undefined` hazards before phase 03.
- Upgrade path: `structuredClone` before the first step, step throw → `RULE_SCHEMA_UNKNOWN`, wrong `to`, duplicate steps, version 0/1.5/NaN all covered; real steps list empty and guarded.

### Checks matrix (8 checks)
1. Concurrency: pure functions, no shared mutable state; the only module state is none. OK.
2. Error boundaries: all issues aggregated then one `StandardRuleCompileError`; zod failures become issues; step exceptions caught. OK.
3. Contracts: see W2, W4, W6.
4. Backwards compat: no exported existing interface changed; stored v1 shape not yet in DB, so W1/W3 are free now.
5. Input validation: strict objects, ISO date, positive sizes; add the key guard (W1).
6. Identity/permission: n/a (no I/O).
7. Query efficiency: n/a.
8. Data leakage: error messages carry rule data only. OK.

### Done Well
- Re-parse with the OLD schemas at the source, so a checker-incompatible shape fails in the compiler, not in a check.
- `uniqueKeyed` refuses to silently lose a map entry when a list key repeats.
- Union error flattening (`flatten()` in `rule-issue.ts`) gives precise paths (`price.prices.license.new`) instead of "Invalid input".
- Tests prove equality against the real loaders on real files and on the expected-legacy fixture; each row of the shape survey has a fixture case and a drift guard; reversed input order, frozen input, and non-mutation are all checked.
- Decisions stripped by construction, never filtered after the fact.
- `upgradePayload` takes steps as a parameter, so tests use fake steps; real steps list guarded.
- File sizes under 200, no `any`, no empty catch, no runtime file touched.

### Actions In Order
1. W1: trademarks and recipients to keyed lists; `MapKey` guard on the remaining records; update fixture, oracle, phase 03 key table.
2. W3: decide slug fold (NFD or none), pin 72 real slugs and non-ASCII cases; write it into plan line 46.
3. W2: per-file compile entry points (seasons, odoo columns, collection children) with re-parse + freeze.
4. W6: `LegacyRuleFiles = RuleSet` (or enforced equality).
5. W4: one code per duplicate fault, defined once; add `PRICE_DUPLICATE_KEY` to phase 05.
6. W7 + JSON round-trip test.
7. W5/S1-S6 as convenient. Keep the shell edits out of this commit.

### Numbers
- Type coverage: not measured (tsc strict clean; no `any`, no non-justified casts beyond two documented `as` in `parse-standard-units.ts:62` and `compile-standard-rules.ts:75`).
- Test coverage: not measured (101 phase-02 tests; every compile branch of `compile-price-rules.ts` is hit by a fixture row).
- Lint findings: 0. `tsc --noEmit`: 0 errors. Full required suite: 12 failures, all `tests/unit/ui/app-shell.test.ts` (shell edits outside this phase).

### Still Unresolved
- Does the project owner want trademarks/recipients as keyed lists (W1)? It changes the plan survey table wording ("map có thứ tự").
- Phase 03 diff must decide how it detects reorder for maps that stay (`pattern_sets`, `variants`, `by_variant_keyword`) or confirm order is non-semantic there (this review says non-semantic).
- Whether `unknown`/`not-sold` should also be allowed on `nesting.allowed.license` (it is: `AmountToken`); confirmed intended.

**Status:** DONE_WITH_CONCERNS
**Summary:** Compiler is exact on today's real rules (101 tests, tsc and eslint clean, no runtime file touched); stored v1 shape is sound except the two free-text-key maps and the slug fold, which should change before phase 03 persists them.
**Concerns/Blockers:** W1 (trademarks/recipients keyed lists + key guard), W3 (slug NFKD), W2 (per-file compile entry points for phase 06), W4/W6 contract tidy-ups. Unrelated app-shell test failures come from uncommitted shell edits; keep them out of the phase-02 commit.

```json
{ "score": 8, "criticalCount": 0, "decision": "REWORK",
  "acceptanceCovered": ["compiler reproduces legacy objects on real rules (order-sensitive)", "re-parse with old schemas + deep-freeze", "4 cover lists always emitted", "each survey row has a fixture case", "typecheck/lint clean", "files < 200 lines", "no runtime file touched"],
  "regressionChecked": ["lib/rules/* loaders and schemas unchanged", "checks consumers read configurations by lookup only", "description cover lists by includes", "peer-mode packs find by configuration+size+subtype", "trademark check order", "app-shell failures are outside phase 02"],
  "contractStatus": "CHANGED", "refuted": [], "unproven": [], "reachableRegressions": [],
  "findings": [
    { "severity": "High", "category": "Contract", "location": "lib/rules/standard/schemas-shared.ts:55", "summary": "trademarks as JSON object map: order is semantic (trademark-format.ts:26) but key reorder invisible to diff; integer-like/empty keys unguarded", "disposition": "Accept" },
    { "severity": "High", "category": "Contract", "location": "lib/rules/standard/schemas-shared.ts:69", "summary": "recipients as object map: free-text keys break the dotted path grammar; use keyed list", "disposition": "Accept" },
    { "severity": "High", "category": "Contract", "location": "lib/rules/standard/product-type-slug.ts:14", "summary": "NFKD fold deviates from plan and the slug is permanent (™ becomes TM)", "disposition": "Accept" },
    { "severity": "High", "category": "Contract", "location": "lib/rules/standard/compile-standard-rules.ts:67", "summary": "no per-file compile entry points; phase 06 needs seasons/odoo/children independent of product types", "disposition": "Accept" },
    { "severity": "Medium", "category": "Contract", "location": "lib/rules/standard/compile-standard-rules.ts:33", "summary": "LegacyRuleFiles duplicates RuleSet without enforcing equality", "disposition": "Accept" },
    { "severity": "Medium", "category": "Contract", "location": "lib/rules/standard/compile-keyed-entries.ts:26", "summary": "duplicate-key faults use COMPILED_SHAPE_INVALID while phase 05 defines dedicated codes; price duplicates have none", "disposition": "Accept" },
    { "severity": "Medium", "category": "Logic", "location": "tests/unit/rules/standard-model-from-legacy-files.ts:109", "summary": "oracle silently takes first cover list when a configuration is in several", "disposition": "Accept" },
    { "severity": "Low", "category": "Maintainability", "location": "lib/rules/standard/compile-standard-rules.ts:67", "summary": "compiled/<file> is a fourth unit prefix consumers must not resolve", "disposition": "Defer" }
  ] }
```

---

## Re-review (rework, 2026-12-01)

Scope: only the rework. Ran: `tests/unit/rules` 178/178 green (10 files); `tsc --noEmit` clean; `eslint lib/rules tests/unit/rules` clean; full required suite 3932 pass, 12 fail = the same 12 `app-shell.test.ts` shell-edit failures as before (not phase 02). No existing runtime file changed (`load-all-rules.ts`, `rule-sets.ts`, `schemas-*.ts`, `lib/checks` have no diff). All code files < 200 lines (largest `compile-description-and-shared.ts` 103, tests <= 155).

| Earlier item | Result |
|---|---|
| W1 trademarks/recipients keyed lists | **Resolved.** `trademarks: [{word, form, decision?}]`, `recipients: [{recipient, words, decision?}]` (`schemas-shared.ts:50,68`); compile goes through `uniqueKeyed` then `Object.fromEntries`, so order is list order; duplicates give `DUPLICATE_LIST_KEY` (tested). Real-rules test asserts `dump(trademarks)` order and `recipientAliases` strict + ordered equal to the loaders. Plan 03/04 updated (`trademarks[word=…]`, `recipients[recipient=…]`, `[=value]` diff for string vs object word). |
| W1 map-key guard | **Resolved.** `MapKey` (non-empty, not a plain number) on `pattern_sets`, `variants`, `by_variant_keyword` (`schemas-map-key.ts`); integer-like case tested with path `price.variants.12`. Empty-key branch has no dedicated test (low). |
| W3 slug | **Resolved.** NFD, no compat fold; documented in the function and plan line 46; `real-configuration-slugs.json` pins the 72 slugs, the test also fails when a configuration is added/removed ("check its slug, then pin it") and checks 72 distinct values. |
| W2 per-file entry points | **Resolved.** `compileProductTypeFiles`, `compileSettingsFile`, `compileRecipientAliasesFile`, `compileOdooColumnsFile`, `compileSeasonsFile`, `compileCollectionChildrenFile` each return `{value}|{issues}`, re-parse with the old schema and deep-freeze (shared `compileLegacyFile`/`toCompileResult`). Tests: parts equal the whole compile (ordered dump, frozen), a broken product type leaves seasons/columns/bubbles compiling, entry points return issues rather than throw. `compileStandardRules` is now composed from them and still throws one `StandardRuleCompileError` with every issue (test: two files, two codes). |
| W6 `LegacyRuleFiles` | **Resolved.** `type LegacyRuleFiles = RuleSet` (type-only import, no runtime cycle); tests use `RuleSet` directly; tsc clean. |
| W4 codes | **Resolved.** `DUPLICATE_CONFIGURATION`, `SEASON_DUPLICATE_OCCASION`, `CHILDREN_DUPLICATE_PARENT`, `ODOO_COLUMN_DUPLICATE_FIELD` defined once in `rule-issue.ts`; new `DUPLICATE_LIST_KEY` for pack size, manual price, trademark, recipient; `uniqueKeyed` takes the code. Phase 05 table gained the row. Each is asserted by an exact-line test. |
| W7 overlap | **Resolved in the oracle** (`standard-model-from-legacy-files.ts:96` throws when a configuration is in several cover lists). Phase 04 importer must do the same (plan 04 line 106 area already lists the shape rules; confirm the overlap error is among them). |
| JSON round trip | **Resolved.** `standard-compile-real-rules.test.ts` stringifies/parses the real-rules model and the fixture, re-parses, asserts `toStrictEqual`, ordered `dump` equality and equal compile output. |

Regression check on the compiled output: real-files test still compares each of the 9 files with the real loaders (`toStrictEqual` + order-sensitive `dump`; configurations/packs/cover lists normalised to slug order only, as in the plan); minimal fixture equals `expected-legacy/` for all 9 keys; old-schema re-parse still last gate (`compiled/<file>` issue test intact); deep-freeze holds for every file including `odooColumns` (frozen as part of the wrapper, then unwrapped) and for the composed `RuleSet`; input not frozen/mutated (test kept). No regression found.

Stored v1 shape, final-safe for phase 03? **Yes**, with two small notes that do not need an upgrade step:
1. `MapKey` does not forbid `.`, `[`, `]` in the three remaining map keys. Real keys are identifiers (`standard`, `12_day`, `sentiment`), so no issue today; phase 03's `formatRulePath` should bracket-quote map keys or the guard should reject those characters. Decide in phase 03 (cheap either way; rejecting later would need an upgrade step only if such a key was stored, so rejecting now is the safer default).
2. The new codes/paths only matter as strings: `DUPLICATE_LIST_KEY` vs warning `DUPLICATE_LIST_VALUE` are distinct; phase 05 must keep word-list duplicates a warning.

Residual low items (not blocking): empty-key branch of `MapKey` untested; `compiled/<file>` prefix still documented but unresolved by consumers (phase 07 to skip it).

**Verdict: APPROVE.**

**Status:** DONE
**Summary:** All earlier warnings resolved correctly; compiled output still equals the real loaders in order, old-schema re-parse and deep-freeze intact, stored v1 shape safe to persist in phase 03.
**Concerns/Blockers:** Decide `.`/`[`/`]` in map keys when writing `formatRulePath` (phase 03); keep the 12 app-shell test failures and shell edits out of the phase-02 commit.
