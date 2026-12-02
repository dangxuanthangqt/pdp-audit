# Group E, phase 09 (image-check flow): tempering report

**Commit tested:** `401ab57` (clean export of HEAD, `git archive`, deps cloned from the working tree, gitignored `tests/fixtures/golden/large` copied in).
**HEAD moved during the run:** HEAD is now `6610f70` (commits `068559f`, `62eb499`, `6610f70` by other agents). Not re-tested; they are outside group E.
**Golden DB:** `/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/e-db/golden-copy.db` (a copy). sha256 before and after every run: `93c18bacb7719d85b474625bbb601991a7beb736750132dce632b3c001511351`, equal to the pristine file and to `large/MANIFEST.json`. The original was never opened for writing.

## Results

| Gate | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` (required, clean HEAD) | exit 0, 148 files passed, 3718 tests passed, 16 skipped (final run) |
| `npx vitest run --config vitest.config.ts` (ported) | exit 0, 3718 passed, 16 skipped |
| `npm run check:port-map` | exit 0 |
| `npm run test:parity` with `PARITY_PYTHON_DB` = golden copy | exit 0, 1651 passed. Full golden path ran (not skipped): 8257 products, 140369 rows compared, 0 diffs, 0 missing, 0 extra |
| `npm run build` | exit 0, no warnings. Routes present: `/image-check`, `/api/image-check/{prepare,import,feedback,status}` |

### Flakiness (concern)
- Run 1 of the required suite failed with 2 tests, both wall-clock assertions: `listing-table-speed` (201.7 ms against a 200 ms bar) and `filter-bar` debounce. Both passed 3/3 in isolation.
- Runs 2 and 3 of the full required suite passed; run 1 was the first full run in a cold clean export.
- These tests are not in group E. Recommendation: relax the timing bars or run them serially.

### Working-tree result (separate, as requested)
- `npm test` in the working tree: exit 1, **12 failed**, 3709 passed, all in `tests/unit/ui/app-shell.test.ts` (11) and `tests/unit/ui/table-filter-header-extensions.test.ts` (1).
- Root cause: `TypeError: window.matchMedia is not a function` (theme-toggle work in `app/layout.tsx` and `components/shell/theme-toggle.tsx`). Matches the expected set.
- The working tree has changed since the session began: `lib/db/migrate.ts`, `lib/image-check/download.ts`, `lib/image-check/manifest.ts`, `vitest.config.ts` are modified; `lib/image-check/image-download-guard.ts`, `lib/image-check/image-sources.ts`, `tests/unit/packaging-extra/` are new. These are not mine and were not tested. The clean-HEAD results above are unaffected.

## Adversarial checks

1. **One bad entry among good ones:** the batch-import and import-and-status suites assert that a bad file stores 0 rows and lists every problem in Python's words. Covered by existing tests, passing.
2. **Path traversal:** CLI (`queue-paths-guard`, `image-cli`) and API covered. API (new, see below): `batch` in `../xmas`, `/etc`, `xmas/../../x`, `a/b`, `""` gives 400. `file` in `../part-1.json`, `results/part-1.json`, `..json`, `.part-1.json` gives 400. Symlinked results file or batch folder pointing out of the queue gives 404 with no job queued.
3. **Guards on the 4 routes:** foreign Host, cross-site Origin, `Sec-Fetch-Site: cross-site`, `text/plain`, and a 1 MB body all refused (403 / 415 / 413) on prepare, import, feedback. GET status and feedback refused for foreign Host and cross-site. New test file, see below.
4. **742/742 fingerprints and 0 wrongly PENDING:** `python-db-fingerprints` (742/742 recompute), `migrate-golden-db` (742 image checks copied; the batched pending set equals the per-product rule; 742 stored checks fresh). Pass with the golden env var set.
5. **Staleness:** `image-import-and-status` asserts a row goes PENDING when the content changes. Pass.
6. **Feedback round trip with prompt_version and accuracy:** `feedback-accuracy` and `image-check-routes`. Pass.
7. **Idempotence:** `migrate-from-python.ts` run twice into a fresh target: both exit 0, and the second run reports nothing new. `npm run db:migrate` run twice: both exit 0. Migrated: 742 image checks, 0 with NULL fingerprint, 8257 products.
8. **Zero network in tests:** a preload (scratchpad `e-netguard.mjs`) recorded every `net.Socket.connect` and global `fetch`. Positive control: 2 entries recorded from a deliberate fetch. Focused image-check run (24 files): 0 entries. The only entry in the migration runs was tsx's own loopback IPC (`localhost`), confirmed by a no-op `tsx -e` run.

### Page on migrated DB
Clean build served on the migrated copy (`PDP_DATA_DIR` with `pdp-audit.db`): `/image-check` 200 with three step headings (Chuẩn bị, Nhập kết quả, Kiểm tra ảnh), `/products/<handle>` 200, `/api/products/<handle>` 200, `/api/image-check/status` 200. A foreign Host gets 403.

## Changes made (tests only)
- **New:** `tests/unit/image-check-extra/image-route-guard-matrix.test.ts`, 20 tests. Fills the gaps above (guard matrix on all four routes, API path boundary, API symlink escapes). Passes 20/20 on clean HEAD.
- **Mutation check:** in the clean export only, disabling the cross-site guard in `lib/views/api-boundary.ts` fails 5 of the new tests. Disabling symlink containment in `lib/image-check/queue-paths.ts` fails 2. Both restored byte-identical to HEAD.
- No implementation file was edited. Nothing staged or committed in the working tree.

## Concerns (for the owner)
1. **Fingerprint source deviates from the group-A follow-up.** The follow-up says "recompute on migrate, do not copy". `lib/migrate/migration-tables.ts` keeps Python's recorded fingerprint when present and recomputes only when absent. This is the more correct staleness semantics (a result stale in Python stays stale), and it is covered by a test, but the deviation needs the owner's acceptance.
2. **Migrated image checks have `prompt_version` NULL** (742 of 742). Python results carry no version, so this is expected, but the accuracy-by-prompt-version report will show them as an unversioned group. Confirm that is the intended display.
3. **Build symlink issue (harness only):** the first `npm run build` failed (exit 1) because a symlinked `node_modules` resolves outside Turbopack's root. Not a code defect; the clean export cloned `node_modules` and the build then passed.
4. **Timing flakiness** (see above).
5. **Working tree is moving:** other agents have uncommitted changes and HEAD advanced. Re-temper the final commit before merge.

## Commands (JSON)

`ts` is the ISO start time from the runner where recorded. Entries marked `null` ran without the logging runner (focused suites and the mutation check); their outcomes are as reported in the text above.

```json
{"commands":[
{"command":"npm run typecheck","exitCode":0,"status":"pass","summary":"tsc --noEmit clean on clean HEAD 401ab57","ts":"2026-11-30T19:01:24Z"},
{"command":"npm run lint","exitCode":0,"status":"pass","summary":"eslint . clean","ts":"2026-11-30T19:01:30Z"},
{"command":"npm test","exitCode":1,"status":"fail","summary":"run 1 of 3: listing-table-speed 201.7ms vs 200ms bar and filter-bar debounce; both pass 3/3 in isolation (flaky)","ts":"2026-11-30T19:01:35Z"},
{"command":"npx vitest run --config vitest.required.ts tests/unit/pages/listing-table-speed.test.ts","exitCode":0,"status":"pass","summary":"isolation rerun 3/3 pass","ts":"2026-11-30T19:03:10Z"},
{"command":"npx vitest run --config vitest.required.ts tests/unit/ui/filter-bar.test.ts","exitCode":0,"status":"pass","summary":"isolation rerun 3/3 pass","ts":"2026-11-30T19:03:12Z"},
{"command":"npm test","exitCode":0,"status":"pass","summary":"run 2: 3693 passed, 21 skipped","ts":"2026-11-30T19:03:23Z"},
{"command":"npm test","exitCode":0,"status":"pass","summary":"run 3: 3693 passed, 21 skipped","ts":"2026-11-30T19:03:50Z"},
{"command":"npx vitest run --config vitest.config.ts","exitCode":0,"status":"pass","summary":"ported suite, pre-new-test: 3693 passed","ts":"2026-11-30T19:02:29Z"},
{"command":"npm run check:port-map","exitCode":0,"status":"pass","summary":"port map check clean","ts":"2026-11-30T19:03:00Z"},
{"command":"npm run test:parity (PARITY_PYTHON_DB=golden copy)","exitCode":0,"status":"pass","summary":"1651 passed; full golden 8257 products, 140369 rows, 0 diffs; golden sha unchanged","ts":"2026-11-30T19:04:55Z"},
{"command":"npm run build (first attempt, symlinked node_modules)","exitCode":1,"status":"fail","summary":"Turbopack: Could not find next/package.json (harness symlink, not code)","ts":"2026-11-30T19:05:58Z"},
{"command":"npm run build (node_modules cloned)","exitCode":0,"status":"pass","summary":"compiled, no warnings, image-check routes present","ts":"2026-11-30T19:06:12Z"},
{"command":"npx tsx scripts/migrate-from-python.ts --from <golden copy> --to <scratch app.db> --no-http-cache (run 1)","exitCode":0,"status":"pass","summary":"review sample 20/20; 0 SKU duplicates","ts":"2026-11-30T19:07:50Z"},
{"command":"npx tsx scripts/migrate-from-python.ts --from <golden copy> --to <scratch app.db> --no-http-cache (run 2)","exitCode":0,"status":"pass","summary":"idempotent second run; review sample 20/20","ts":"2026-11-30T19:08:00Z"},
{"command":"npm run db:migrate (run 1)","exitCode":0,"status":"pass","summary":"migrations applied","ts":"2026-11-30T19:08:13Z"},
{"command":"npm run db:migrate (run 2)","exitCode":0,"status":"pass","summary":"idempotent","ts":"2026-11-30T19:08:14Z"},
{"command":"npx vitest run (focused image-check + golden suites, PARITY_PYTHON_DB set, network recorder on)","exitCode":0,"status":"pass","summary":"24 files, 116 passed, 1 skipped; 0 outbound connections recorded","ts":null},
{"command":"npx vitest run --config vitest.required.ts tests/unit/image-check-extra/image-route-guard-matrix.test.ts","exitCode":0,"status":"pass","summary":"new file: 20/20","ts":null},
{"command":"mutation: cross-site guard and symlink containment disabled (clean copy)","exitCode":1,"status":"pass","summary":"expected failure: 7 of 20 new tests fail, guards restored byte-identical","ts":null},
{"command":"npm run typecheck (final, with new test file)","exitCode":0,"status":"pass","summary":"clean","ts":"2026-11-30T19:09:51Z"},
{"command":"npm run lint (final)","exitCode":0,"status":"pass","summary":"clean","ts":"2026-12-01T01:31:47Z"},
{"command":"npm run check:port-map (final)","exitCode":0,"status":"pass","summary":"clean","ts":"2026-12-01T01:31:54Z"},
{"command":"npm test (final, clean HEAD + new file)","exitCode":0,"status":"pass","summary":"148 files passed, 3718 passed, 16 skipped","ts":"2026-12-01T01:31:58Z"},
{"command":"npx vitest run --config vitest.config.ts (final)","exitCode":0,"status":"pass","summary":"3718 passed, 16 skipped","ts":"2026-12-01T01:32:47Z"},
{"command":"npm test (working tree, uncommitted user work)","exitCode":1,"status":"fail","summary":"expected: 12 failures in app-shell (11) and table-filter-header-extensions (1), window.matchMedia is not a function","ts":"2026-12-01T01:33:32Z"}
]}
```

**Status:** DONE_WITH_CONCERNS

**Summary:** Group E gates pass on clean HEAD 401ab57: typecheck, lint, required and ported suites, port-map, parity (full 8257-product golden run, 0 diffs), build. Added 20 route-guard and API path-boundary tests (mutation-checked). Concerns: timing flakiness in two UI tests, the fingerprint source choice differs from the group-A follow-up, HEAD and the working tree moved during the run.

**Concerns/Blockers:**
- The fingerprint migration keeps Python's recorded fingerprint and recomputes only when missing. The group-A follow-up says "recompute, do not copy". Owner acceptance needed.
- All 742 migrated image checks have NULL `prompt_version`. Confirm the accuracy report's display of unversioned results.
- Two timing-bound UI tests (`listing-table-speed`, `filter-bar`) failed once in a cold full run. Recommend relaxing or serializing them.
- The working tree holds other agents' uncommitted changes, and HEAD is now `6610f70`. Re-temper the final commit before merge.
