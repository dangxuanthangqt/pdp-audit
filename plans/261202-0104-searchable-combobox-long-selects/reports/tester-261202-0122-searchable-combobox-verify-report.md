# Tester report: searchable Combobox (uncommitted, pdp-audit-web)

**Scope:** verify only, no implementation edits, no commit. Work context: /Users/dang.xuan.thang/Desktop/Lovepop_audit/pdp-audit-web

## Commands and real exit codes

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | clean |
| `npm run lint` | 0 | clean |
| `npm test` (vitest.required.ts) | 0 | 242 files passed, 3 skipped; 4442 tests passed, 15 skipped |
| `npm run build` | 0 | all routes built (incl. /collections/[handle], /season/[slug], /reports, /image-check, /rules/history, /design-system) |
| `E2E_PYTHON_DB=<golden copy> E2E_SKIP_BUILD=1 npx playwright test <7 specs>` run 1 | 1 | 14 passed, 4 failed (see below: environment, not reproduced) |
| same command, the 4 failing specs alone | 0 | 12 passed |
| same command, full 7-spec set, run 2 | 0 | 18 passed |

E2E specs: image-check, collection-review, rules-browser, accessibility, export, done-reopen, jobs-offline-429. These cover the named specs plus those that visit the listing and season pages. The golden DB sha matched MANIFEST (the setup checks it).

## E2E run 1 failures (not caused by this change)

- Three failures (accessibility on /rules/shared, done-reopen, jobs-offline-429) show only `ENOENT` on `test-results/.playwright-artifacts-*` traces.
- collection-review failed on a post-reload `toHaveValue('NEEDS_FIX')` with "element(s) not found".
- A second Playwright run from the same repo started at 01:26:58, while run 1 was in progress. Playwright clears the shared `test-results/` directory, and both runs use fixed app ports, so the runs collided.
- After that run went idle, the 4 specs passed alone (exit 0) and the full set passed again (exit 0). Treat run 1 as invalid, not as a flake in the change.

## Manual Playwright MCP check (dev server on 127.0.0.1:3000, /image-check)

- ArrowDown on the focused "Collection" trigger opens the popover with focus in "Tìm collection".
- Typing "giang" shows "Không tìm thấy collection nào" (no title on this DB matches). Expected.
- Typing "FALL" (uppercase) filters to the matching collection. ArrowDown and Enter select it, and the trigger shows the label with the handle and product count.
- Esc closes the popover and focus returns to the trigger `BUTTON`.
- Screenshots: `/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/6e52f899-e970-4d57-a9e9-3a7cb444a679/scratchpad/combobox-1280.png` and `.../combobox-390.png`.
- At 390px the list scrolls, the selected row is checked, and `scrollWidth - clientWidth` is 0.
- Accent-less matching of Vietnamese titles was not exercised: no Vietnamese-titled collection was on screen. The unit tests for `search-normalize` cover it.

## Text and test-diff checks

- "Python" / "1:1" in changed UI files: no visible text. Hits are a code comment and the `PythonSourceBlock` identifier in `app/(pages)/rules/history/page.tsx`, and a doc comment in `components/features/rules-reports/python-source-block.tsx`. The component renders no "Python" string.
- `git diff tests/`: no assertion removed or weakened. Replacements only:
  - `image-check.spec.ts`: `toHaveValue(COLLECTION)` is now `toHaveText("<title> (<handle>) · <n> sản phẩm")` from the read model. This is a stronger check of the displayed label, but it no longer asserts the handle value directly. Judged equivalent, not weakened.
  - Unit tests: `selectOptions` replaced by `pickComboboxOption`. New tests added for the searchable select.

## Not done

- Coverage was not measured (not in the Scope Contract).
- The unit suite ran once. No repeat run for flakiness.

**Status:** DONE_WITH_CONCERNS
**Summary:** Typecheck, lint, the full unit suite (4442 passed), and the production build all exit 0. The targeted E2E set passes 18 of 18 on a clean run, and the keyboard flow on the Collection combobox works.
**Concerns/Blockers:**
1. The first E2E run had 4 failures caused by an overlapping Playwright run in the same repo. Rerun clean, so E2E needs no fix. Run one E2E at a time per repo.
2. Outside the Scope Contract and uncommitted: `docs/pdp-check-mechanism.html` (untracked), `docs/design-system.md` (modified), and `plans/`. Confirm they belong in this change or leave them out of the commit.
3. The image-check spec's `toHaveValue(handle)` became a label `toHaveText`. Acceptable, but confirm you accept it.
