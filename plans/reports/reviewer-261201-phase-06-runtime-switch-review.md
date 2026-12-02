# Review — phase 06 (runtime switch to DB rules)

Date: 2026-12-01 · Verdict: **APPROVE** · no critical findings.
(The reviewer returned this inline; the controller saved it here.)

## What the reviewer verified independently
- **Phase-06 tests:** 25 test files, 106 passed / 5 skipped.
- **Concurrent first start:** 3 processes on a fresh DB give exactly 1 `python-sync` change set and 72 product types; all 3 load ok at version 1.
- **`db:migrate` on a fresh DB:** imports 80 changes; running it again reports "up to date"; no `./data` folder is created.
- **Implementer logs** agree with the claims:
  - parity 1651/1651;
  - `npm test` 4292 passed;
  - e2e 13/13;
  - compare:python result D1 = D0 (14 cells).

## Warnings
- **W1 — log spam and repeated work while the import keeps hitting `retry`.**
  - Where: `lib/rules/app-rule-source.ts:41,59`.
  - Fix: log only when the status or block changes, and add a short back-off before running again.
- **W2 — Turbopack traces the whole project.**
  - Where: `lib/rules/sources/yaml/read-catalog-yaml.ts:60`.
  - Fix: `readdirSync(/* turbopackIgnore: true */ dir)`, then rebuild and confirm the warning is gone.
- **W3 — the e2e oracle leaves a closed handle in the global DB slot.**
  - Where: `tests/e2e/support/read-models.ts`.
  - Fix: use `closeDb()`, or clear the global after closing.
- **W4 — the catalog job now refuses on RULES_EMPTY.**
  - This is acceptable.
  - Add one sentence to deviation 16: with empty or too-new rules, the Odoo load, seasons and the catalog job refuse, because there is no last good value.
  - Optional: resolve the manual lists before the `on_site` transaction in `site-links.ts:38`.
- **W5 — two tests are missing:**
  - a two-handle import race test;
  - a test that a set `PDP_COLLECTION_CHILDREN_FILE` is ignored.
- **W6 — module-level state may be duplicated across route bundles.**
  - Act only if duplicate log lines appear; the fix would be to hold the state on `globalThis`.

## Suggestions
- **S1:** the `app/error.tsx` regex `/\.ya?ml: /` no longer matches rule error lines. Hand this to the UI session: match ` › ` or drop that branch.
- **S2:** `docs/dev-setup.md:115` still describes the retired variable (phase 08). Stale "yaml" comments remain in `settings-view.tsx:23` and `load-reports.ts:49`.
- **S3:** in `load-all-rules.ts:101-103`, document that explicit options also drop the import block.
- **S4:** in `worker/main.ts`, take the worker lock before `ensureRulesOnce`.
- **S5:** a job that reads the rules several times may see two versions if a sync lands in between. This is the same as the old behaviour; no action needed.
