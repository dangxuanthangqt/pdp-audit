# Tester report: cancel background jobs (plan 261203-0211)

Date 2026-12-03. Verify only, no source edited.

## Scope Contract
- Changed: cancel route/lib/UI/i18n/guide files listed in the brief. Impacted: queue claim, /api/jobs contract, strip/dialog/history, impact-job-queue.
- Verified: feature unit tests + rules-impact-job + guide coverage/map-keys/bold-names + catalog parity + job-api-routes; gates; one Playwright run.
- Skipped: full vitest (orchestrator: 387 files / 5506 tests green), unrelated E2E specs. Safety-critical (API contract + DB mutation): cancel route contract tests read in full.

## Runs (real exit codes)
| Command | Exit | Result |
|---|---|---|
| `npx vitest run --config vitest.required.ts <13 files: cancel-job, job-cancel-route, cancel-running-job, global-job-strip-cancel, cancelled-job-display, cancel-job-client-and-queue-dialog, global-job-strip, rules-impact-job, guide-screens-coverage, guide-screen-map-keys, guide-bold-names-match-ui, message-catalog-parity, job-api-routes>` | 0 | 13 files, 136 tests pass |
| `npm run typecheck` | 0 | clean |
| `npm run lint` | 0 | clean |
| `npm run i18n:scan` | 1 | 1 hit: `lib/ui/search-normalize.ts:7 /đ/g`. File unchanged by this work (git status clean for it; last touched in commit 6636378 / 3697711). Not this feature. |
| `E2E_PYTHON_DB=<golden copy> npx playwright test job-cancel jobs-429 dashboard` run 1 | 1 | dashboard, job-cancel pass; jobs-429 failed with `ENOENT test-results/.playwright-artifacts-0/...` = another session's Playwright running (pid 14092/17462 seen). Not believed. |
| same, `jobs-429.spec.ts` alone (run 2) | 0 | pass (but another session's run started 22 s earlier; overlap again) |
| same 3 specs (run 3, after the other run ended, no other playwright process) | 0 | 3 passed in 37 s: dashboard, job-cancel (835 ms), jobs-429 |

Evidence for run 3 is the valid one. No `Python`/`.bat`/`1:1`/"cửa sổ đen" in new vi/en strings (grep of common, sources, guide-screen-sources, guide-screen-dashboard). `git diff worker/index.ts` empty (phase 01 criterion). `docs/decisions/job-cancel.md` exists.

## Contract coverage (could each test really fail?)
| Contract | Test | Verdict |
|---|---|---|
| 200 + Job contract + no-store; queued scan cancelled | job-cancel-route | covered |
| 404 unknown; 409 finished; 2nd call 409; row unchanged | job-cancel-route, cancel-job | covered |
| 409 running odoo-load/image-import/check-access/holidays/rules-impact, row unchanged | route + cancel-job (it.each) | covered |
| 400 ids 0,-1,abc,1.5,01,>2^53 | route | covered |
| Cross-site: foreign Host, cross Origin, Sec-Fetch-Site cross-site, Origin null -> 403 and nothing cancelled | route | covered |
| 503 DB failure (catch branch) | none | UNCOVERED (see below) |
| Race: job turns done between decision and UPDATE -> finished, result/finishedAt not overwritten | cancel-job "race" (flips row to done before call; conditional WHERE would fail if replaced by blind UPDATE) | covered |
| Cancelled running job not overwritten by completeJob (handler returns late result) | cancel-running-job test 3, asserts failed/cancelled, result null, log "result discarded" | covered |
| Not overwritten by failJob (handler throws after cancel) | cancel-running-job test 1 (handler rethrows), log "failed or stopped outside this worker" | covered |
| Stop at next progress report; signal aborted; next job claimed afterwards | cancel-running-job tests 1, 2 | covered |
| Cancelled queued job never claimed | cancel-running-job test 4 | covered |
| Real scan handler stops mid-PDP | scan-job-progress-detail (JobStopped) + jobNotifier test | covered (pre-existing) |
| Draft discard (cancelImpactJob) through same function, IMPACT_CANCELLED === 'cancelled' | cancel-job + rules-impact-job | covered |
| UI: queued no confirm; running confirm, keep sends nothing, "Đang dừng…" until grace / next job seen; odoo-load running has no button; 409 and 503 messages | global-job-strip-cancel | covered |
| Labels "Đã huỷ" vs "Thất bại" (JobProgress, JobStatusBadge) | cancelled-job-display | covered |
| Dialog cancel + client mapping 404/409 -> ended, else failed | cancel-job-client-and-queue-dialog | covered |
| E2E queued cancel -> strip drop, API failed+cancelled, history "Đã huỷ" | job-cancel.spec | covered (fake running row removed in finally) |

## Uncovered credible regressions
1. 503 branch of the route (`getDbHandle()` / `cancelJobRow` throws) has no test; the plan lists 503. Smallest test: in `tests/unit/jobs-extra/job-cancel-route.test.ts`, `vi.spyOn` on `cancelJobRow` (or close the app DB) to throw, expect 503 + "Could not cancel the job (database unavailable)." and that the error is logged, not leaked. Low-medium value: it is the only status code in the plan table with no assertion, and it guards the "never 500 with a stack" contract. (Client side 503 -> "failed" is covered.)
2. `check` jobs (and a scan inside its final "Running checks" phase) are cancelled in the DB immediately but the handler cannot stop: `checkCollection` (worker/jobs/scan.ts) has no `notify`/signal calls. The row stays failed/cancelled (verified by test 3), but the worker stays busy until checkCollection returns, so the next queued job waits, and the strip's "Đang dừng…" is dropped after STOP_GRACE_MS regardless. Not a test gap per se: no real-handler test, only fake handlers. Observational; confirm with the plan owner that `check` belonging to CANCELLABLE_RUNNING_TYPES is acceptable given this (plan risk table said "loại khỏi danh sách nếu có"). Duration of checkCollection for a big collection not measured.
3. worker.stop() after an external cancel (failJob 'stopped' guarded by `running(id)`) has no test; it shares the same WHERE guard proven by tests 1 and 3. Not worth a test.

No padding tests proposed beyond item 1.

## Other
- Concurrent session overlap: 3 times another Playwright run was live when I looked (my `ps|grep` idle check missed it once: `pgrep -f` self-matches the shell; use `ps -axo pid,etime,command | grep "playwright test"`). First red (jobs-429 ENOENT) was overlap, rerun clean green.
- Offline-scan removal items (jobs-429 rename, deleted offline-scan-parity test) not chased.

Unresolved: item 2 acceptance of `check` as cancellable; whether to add the 503 route test.
