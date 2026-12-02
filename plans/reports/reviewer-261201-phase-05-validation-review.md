# Review — phase 05 (cross-unit validation)

Date: 2026-12-01 · Verdict: **REWORK (small)** · no critical findings.
(The reviewer returned findings inline; the controller saved them here.)

## Measured
- Phase-05 tests: 63/63 pass.
- `tests/unit/rules` + `tests/unit/db`: 519/519 pass.
- `tsc --noEmit` and eslint on the phase-05 surface: clean.
- `rules:check`: exit 0.
- Largest phase-05 file: 133 lines.
- Not run here: full `npm test` (the tester ran it green); coverage.

## Key constraint holds
- **Real rules:** 0 blocking issues; the 2 known warnings are `UNUSED_PACKS` (1) and `NAME_PATTERN_OVERLAP` (1).
- **Per-job isolation:** duplicate checks block only their own unit, for `odoo-columns`, `seasons` and `collection-children`.
- **Odoo blocking set:** matches Python `audit/fetch/odoo.py:90,102,104`.
- **Peer-mode copies:** faithful to `peer-mode.ts:92,100`.

## Warnings
- **W1 — issue paths use list indexes; history uses keyed paths.**
  - Issue paths are index-based (`occasions[1].range`), but the history paths in `rule-path.ts` are keyed (`occasions[occasion=Kwanzaa].range`). Index paths shift when a list is reordered, so they will never match history. The phase 06 example already shows the keyed form.
  - `issuePath` and `joinIssuePath` in `rule-issue.ts:84` do not escape keys, so a map key containing `.` splits wrongly.
  - Fix in one place:
    - export the key tables (`KEYED_LISTS`, `WORD_LISTS`, `selectorOf`) from `rule-value-diff.ts`;
    - add a `keyedIssuePath(value, parts)` helper that goes through `formatRulePath`;
    - fall back to the index when a key is missing or duplicated;
    - apply it in `ruleIssuesFromZod` and in the phase-05 checks, and use it for the prose inside messages too.
- **W2 — `NAME_PATTERN_OVERLAP` misses the naming unit.**
  - The issue's `related` lacks `shared/naming` when a pattern comes from a pattern set. As a result, `validateUnitChange('shared/naming', …)` misses the overlap (reproduced).
  - Fix: add `shared/naming` to `related`, with a test.
  - Hardening: for every cross-unit code, a test that editing either source unit surfaces the issue.
- **W3 — the unit-to-job mapping is not in code.**
  - `compiled/<file>` issues carry no `related`, and the mapping from units to the jobs they block does not exist yet.
  - Fix: export `UNITS_BY_JOB` from `issue-severity.ts`. Test that a `compiled/retailPrices` error blocks none of the 3 data jobs.
- **W4 — the pre-write check is all-or-nothing.**
  - A blocking issue in one data unit (for example a duplicate bubble) refuses the whole import. That gives `RULES_STALE`, which also blocks the check jobs.
  - This is a controller decision.
- **W5 — some issues point at units that do not exist.**
  - `product-types/?` for an empty slug, and the `SKIP_LIST_MISMATCH` case on a product type that does not exist yet.
  - Fix: use `WHOLE_RULES_UNIT` with `path` = the configuration, and document the convention.
- **W6 — `SEASON_DATE_RULE_INVALID` checks fields the provider never reads.**
  - `holiday-providers.ts:66-77` reads only the first of `fixed` / `range` / `rule`.
  - Fix: check only that first present field.

## Suggestions
1. Make the severity-table completeness test two-way, excluding `CATALOG_*`.
2. Pass `'python-copies'` explicitly in the default-severity assertions, so the phase 09 flip is a one-line change.
3. Drop the self-reference in `DUPLICATE_CONFIGURATION`'s `related`.
4. Skip `packOverlaps` for `peer_mode` (it double-reports with `UNUSED_PACKS`).
5. Have `rules:check --warnings` print the validation warnings grouped by code.
6. Log `readCatalogYaml().issues` in `validate-before-write.ts` instead of dropping them.

## Decisions reviewed
1. Reusing the compiler entry points: OK.
2. A duplicate product type reports only `DUPLICATE_CONFIGURATION`: OK.
3. `seasons.excluded` exempt from `UNUSED_SHARED_PARAM`: verified; no reader in the app or in Python.
4. `RULE_WITHOUT_DECISION` stays info:
   - OK for phase 05.
   - Phase 09's "decided_on ≥ cutover date" rule needs history input; flipping the constant will not produce it.
5. `CATALOG_PARAM_DANGLING` checks only `shared:` params: OK.
6. Season date checks: see W6.
7. Catalog checks kept out of `validateRuleSet`: consistent with the plan. Phase 06 should state that catalog issues are shown but never block.
8. `rules:check` prints only blocking issues: acceptable.
9. Issue placement: see W1 and W5.

## Re-review (rework) — APPROVE
- **Checks:** 539/539 tests pass in `tests/unit/rules` + `tests/unit/db`. Typecheck and lint are clean. `rules:check` exits 0, and `--warnings` prints exactly the 2 known warnings.
- **W1, keyed issue paths: resolved.**
  - Paths are built through `formatRulePath`, using the `selectorOf` and key tables from `rule-value-diff.ts`.
  - 68 issue paths from a model with injected duplicates all parse with `parseRulePath`.
  - For the same field, the issue path equals the history path (e.g. `occasions[occasion=Christmas].fixed`).
  - Duplicate-key issues deliberately keep the index form.
- **W2: resolved.** `shared/naming` is added to `related`, and there is a test that editing either involved unit surfaces the issue, for every cross-unit code.
- **W3: resolved.** `UNITS_BY_JOB` and `blocksJob` are in place, and `compiled/<file>` issues carry `related`. A `compiled/retailPrices` error blocks only `checks`.
- **W5: resolved.** Configuration-level issues go on unit `rules` with path = the configuration.
- **W6: resolved.** Only the first present date field is checked.
- **W4:** kept as the controller decision.
- **Suggestions (not blocking):**
  - Use the index fallback when the last path segment is the element's own key field.
  - Add a test asserting issue path == diff path.
  - Keep `rule-issue.ts` → `history/` free of import cycles.
