# Reviewer — group B (phase 02 + 07), diff 2c616b1..ec7e9ac

Verdict: REWORK (minor). Score 8.7/10. 0 critical, 9 warnings, 12 suggestions. (Persisted by controller from the reviewer's returned report.)

Evidence: tsc/eslint 0; npm test 1078/1078; ported 249/249 red, all NotImplementedYet; check-port-map 249/249; build ok. Ported tests: literal-string sweep over all 12 Python files + conftest, assert-count parity (165 functions), ~70 cases side by side. py-compat vs CPython: casefold/lower/isalpha/isupper/isspace and \w\d\s 0 diffs over 286,719 chars (only Unicode 15 vs 17 new chars, U+0295 islower). 57 constant regexes translate.

## Warnings
- W1 Job wire shape: lib/ui/job-snapshot.ts:7-15 camelCase vs lib/views/types.ts:159 snake_case; all progress fields nullish → silent indeterminate bar. Derive schema from Job contract, require progress, test default fetcher. JobStatus defined 3×.
- W2 .gitattributes misses docs/business-rules/** (sha256 tests red on Windows autocrlf); stop hashing living Python docs (PROGRESS.md etc.) in the required suite — keep YAML drift check.
- W3 py-compat missing difflib (naming.py:178 SequenceMatcher.ratio, :506 opcodes autojunk=False) and html.unescape (fetch/parse.py:20) despite fixtures (11 + 57 cases); json.dumps indent=2 (image_desc.py:235) undecided.
- W4 Strict Zod: one YAML typo breaks every loader; no error surface (DataStatus.rules lacks error, no app/error.tsx). Keep strict, add error path + test.
- W5 loadRuleFile returns cached object (load-rule-file.ts:99-102); Python copies (runner.py:143 setdefault). Deep-freeze. Also mtime+size miss; empty int-keyed map; int/float loss documented.
- W6 check-port-map not wired into npm scripts / CI.
- W7 DataTable selection not pruned when data changes (data-table.tsx:66-67,85) → bulk action on hidden rows.
- W8 Toasts: errors auto-dismiss 5 s (WCAG 2.2.1); z-50 equals Drawer/Lightbox → hidden under drawer. Persist errors / pause on hover-focus; z-[60].
- W9 Fixed row height (estimateSize, overflow-hidden, 48 px) won't fit collection detail rows (images, 44 px select, note) — decide measured rows vs pagination before phase 08.

## Ported-test deviations
All three accepted (live-grid recorded path assertion — but assert badPaths empty in all 5 makeSf tests; flash_sale true; test_spelling not skipped). Add process rule: assertion fixes only with side-by-side Python proof recorded in port-map.json. portedModule() casts dynamic import unchecked — switch to static imports later.

## Notes for later phases
- PyFloat wrapping: products.price/compare_at_price (phase 06), Odoo retail_price/original_msrp etc. via applyPyTypes (03/04); Date needs `default`.
- IGNORECASE İ/ı and Unicode 15 vs 17 drift: document.
- Dynamic regexes (naming.py:224, price.py:458, seasons.py:28) need parity tests when built.
- app/page.tsx vs app/(pages)/page.tsx conflict (phase 08 must delete app/page.tsx); [sku] vs [handle] route (phase 08 says sku, 06 says handle); /season index missing; breadcrumb for /products.
- Suggestions: dedupe STATUSES/ReviewStatus; banner dismiss 36 px undocumented; "Kiểm tay" → "Kiểm thủ công"; DataFreshness `now` default → hydration mismatch; FilterBar needs boolean toggles + Suspense note; BulkActionBar clear on success, role=status mount; lang marking for English rule text; remotePatterns pathname; next/font needs network at build; /api/rules must not pass user paths to loadRuleFile.

## Blocks
03: W3 html.unescape, PyFloat rules. 04: W3 difflib, W5. 08: W1, W4, W7/W9, page conflict, route key. 05/06: W1 + PyFloat guidance.

Open: strict-vs-degrade on Vi's YAML edits during parallel run; build-time Google Fonts on Vi's machine; real-browser checks unverified.
