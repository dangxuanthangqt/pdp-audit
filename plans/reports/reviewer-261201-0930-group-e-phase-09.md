# Review: group E, phase 09 image-check flow (e78dc95..401ab57)

## Scope
- 76 files, ~4.4k lines (lib/image-check, worker jobs, 4 routes, CLI, page + components, docs, migration, tests). Depth: full on logic, security and parity.
- Checked in a clean export of HEAD (scratchpad rv-e/head), not the working tree.

## Assessment
Ready. No critical finding. Business parity with Python verified by running both sides, not by reading:
- Manifest fixture regenerated from the real Python `build_batch`: byte-identical to the committed `python-manifest-expected.json`; TS test compares text (indent=2, ensure_ascii=False), requests, sleeps, parts.
- `validate_results`: differential run Python vs TS on 4 hostile payloads (non-dict, bad results, duplicate/unknown handles, bad statuses/reasons/observations/summary/overall): messages identical. Only difference: Python crashes on an unhashable handle (deviation 11, documented).
- `select_products` on the golden DB (2 collections x 5 option sets): same handles, same skip counts.
- `image-status` for pop-up-christmas-cards: stdout byte-identical to Python (1259 products, 740 checked, 519 pending, all sentiment).
- Pending set over all 8257 products: 7500 in both. Migration on pristine golden DB: image_checks 742/742, fingerprint column non-null for all, equals the Python result JSON fingerprint, equals recomputation from the migrated product (0 mismatches); second run all "same", backup taken.
- Sub-agent prompt, grading rules, docs: `diff` against Python docs shows only command/path/location lines changed; the "What to check"/"Grading" text and prompt block are verbatim. PROMPT_VERSION hash is test-guarded.

Numbers: tsc exit 0; eslint exit 0; `test:ported` 3693 passed / 21 skipped / 0 failed (includes the 9 ported test_image_desc tests, assertions untouched: no diff in tests/unit/image-check or port-map); required suite 3692 passed, 1 failed = `listing-table-speed` 211 ms vs 200 ms while tsc ran concurrently, passes alone (not group E code). With PARITY_PYTHON_DB: fingerprints, migrate-extra, listing-golden 27/27. `next build` not confirmed by me: my build run was killed (exit 137, resource limit); earlier build evidence is the controller's.

## Critical
None.

## High
None.

## Medium (warnings)
1. Stale image cache reused for changed products. `lib/image-check/download.ts:27,66` and `lib/image-check/manifest.ts:85`: files cached by position `NN`. A product is re-prepared precisely because its content changed; if `image_urls` changed, old `01.jpg` is reused, the AI grades old pictures against new text, and the new fingerprint makes the result "fresh". Python has the same flaw (parity), but it is not listed in `docs/decisions/python-bugs-found.md`. Fix: record it there; better, key the cache on a hash of the URL (`NN-<sha8>.ext`) or store a `<stem>.url` sidecar and refetch on mismatch (a deliberate, documented deviation).
2. No host allowlist or size cap on CDN download. `lib/image-check/download.ts:74-80`: any URL in `image_urls` is fetched with redirects followed and `arrayBuffer()` unbounded (60 s timeout only). All 38,012 stored URLs are https cdn.shopify.com today, README says so, but nothing enforces it. Fix: reject non-https or hosts other than `cdn.shopify.com` (put in `errors`, like the handle guard in manifest.ts:80) and cap bytes (e.g. 20 MB, check `content-length` then stream).
3. Import transaction is deferred. `lib/image-check/import.ts:88`: `h.db.transaction(...)` without `{ behavior: 'immediate' }` (enqueue.ts and feedback.ts use it). When a result lacks a fingerprint the loop reads (`productRow`, line 97) before the first write; a web write in between gives SQLITE_BUSY_SNAPSHOT and the job fails (nothing stored, retry works). Fix: `{ behavior: 'immediate' }`.

## Low (suggestions)
4. `lib/migrate/migration-tables.ts:105`: `image_checks` is SOURCE_WINS over `[handle,result,checked_at,model_note,fingerprint]`; with `--force` over app imports the Python result replaces the newer one but the app's `prompt_version` and feedback stay attached. Set `prompt_version` null when the result is overwritten, or keep the newer target row. (Re-run without `--force` is refused: imports run as jobs.)
5. `docs/decisions/python-deviations.md` entry 11 omits that in a batch import a handle in two files is not an error, later file wins (`lib/image-check/import.ts:126`). Add one sentence.
6. `components/features/image-check/prepare-step.tsx:38,106`: finished prepare outcome and job panel stay visible after switching collection (ImportStep is keyed by collection, PrepareStep is not). Key it or clear on change.
7. `lib/image-check/import.ts:44-58` and `lib/image-check/batch-info.ts:28`: `manifest.json` is read without the symlink containment applied to results files. Only fingerprints/summary leave it and the sub-agent cannot create links, so negligible; use `resolveInQueue` for consistency.
8. `lib/image-check/import.ts:104`: `prompt_version` is the manifest's at prepare time, not the prompt the grader actually read. Fine while prompts change only with a version bump; state this in README "Prompt version".
9. Pre-existing, not group E: `tests/unit/pages/listing-table-speed.test.ts` is timing-sensitive under load.

## Edge cases turned up
- Python `limit` negative slices from the end; the port refuses limit < 1 in CLI and API (deviation 12, fine).
- A result with a non-string truthy fingerprint: column null, JSON keeps it; staleness reads JSON first, so consistent.
- Re-prepare moves unimported `results/` aside (`results-<time>/`), recoverable but not shown by the Import step. Python behaves the same.
- Feedback tied to `result_checked_at`: two imports with the same `checked_at` keep old feedback on the new result (only if the file is identical in time).

## Judgement on deviations 10-13
- 10 (ai-queue layout, parts by app, results moved aside): justified (plan), manifest keys/values/layout proven equal to Python.
- 11 (queue-only import, whole batch all-or-nothing, unhashable handle reported, handle guard on download): justified, security requirement; add the duplicate-across-files note (item 5).
- 12 (prompt_version, feedback, bubbles, CLI as jobs, refuse limit<1 and the contradictory sentiment flags): justified, additive.
- 13 (migrated result without fingerprint can go stale): justified; copy-from-Python-when-present is the correct choice. "A result already stale in Python stays stale" is right: recomputing would silently mark an outdated verdict as current. Golden data: all 742 carry one, no effect. No undocumented deviation found beyond item 5 and the unrecorded Python cache quirk (item 1).

## Done well
Single fingerprint implementation used by manifest, import, staleness, migration; Python-generated parity fixture committed with its generator; validation messages exact; path guard resolves symlinks and routes never take a path; payload normalised so web and CLI dedupe; POST /api/jobs still rejects image types; guards via shared `handle()` on all 4 routes; manifest has no prices/revenue; per-step pending, toasts, aria-live, role=alert, all errors listed on import refusal; all files under 200 lines.

## Acceptance criteria (study-context)
All 10 met; build verified only by controller evidence (see Numbers).

## Actions in order
1. Item 1 (record or fix cache keying), 2. item 2 (host + size), 3. item 3 (immediate tx), 4. items 4-5 docs/migration, 5. UI/tidy items 6-8.

## Still unresolved
- `next build` on HEAD not reproduced by me.
- Axe/real-browser run of /image-check not repeated by me (component and page tests green).
- Item 1 needs a user decision: keep Python parity or fix the cache key.

## Re-inspection (fixes for findings 1-6, commits 463a974..886ae6c)
Read the diffs and ran them in a clean export of 886ae6c: image-check, pages and migrate suites 240 passed / 4 skipped; tsc exit 0; eslint exit 0. Controller reports npm test 3736 passed and a green build; my own build run was killed (exit 137), so build rests on the controller.
1. Cache: `sources.json` sidecar per `<handle>/w600`; a file is reused only if its recorded URL equals the current one, else dropped and refetched. File names and manifest unchanged. Python bug 7 and deviation 14 recorded. Fixed.
2. Download: https plus host allowlist (cdn.shopify.com, `PDP_IMAGE_HOSTS`), redirects followed by hand (3 hops, each checked), 15 MB cap by content-length and while streaming, refusals not retried. Test env widens hosts to the fake ones only in vitest.config.ts. Deviation 15. Fixed.
3. Import transaction now `immediate`; test holds the lock and counts only the web write made meanwhile. Fixed.
4. Migration: `clearOnOverwrite: ['prompt_version','feedback']` applies only when an existing image_checks row is overwritten; unchanged rows still skip. Fixed.
5. Deviation 11 now notes later-file-wins. Fixed.
6. Prepare outcome resets on collection change (`reset()` in useImageJob). Fixed.
7/8 deferred, noted in README Known limitations. No new findings. Verdict rewritten: SEALED, score 9.5, humanSignedOff false (user signs off).
