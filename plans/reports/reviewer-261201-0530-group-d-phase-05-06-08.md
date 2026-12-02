# Reviewer — group D (phase 05 + 06 + 08), diff f74043e..e62d755

Verdict REWORK, 7.8/10, 1 critical. (Persisted by controller.) Port fidelity confirmed with the golden DB: 742/742 image fingerprints, Excel cell-for-cell, golden migration, offline-scan parity (12/12 golden tests). tsc/eslint 0; required 3553 pass.

## Critical
C1 lib/jobs/request-guards.ts:15-19 rejectCrossSite compares Origin with new URL(request.url).origin; Next 16 request.url is always localhost → (a) every mutation 403 on http://127.0.0.1:PORT (blocker); (b) hostname check never sees the real Host → DNS rebinding: GET /api/collections, /api/export, /api/rules with Host: evil.example → 200. Fix: check Host header ∈ loopback set, Origin.host === Host, refuse Sec-Fetch-Site: cross-site; guard GET /api/jobs and /api/jobs/[id]; tests with Host ≠ URL.

## Warnings
- W1 job result never shown (lib/ui/job-snapshot.ts:8 picks progress only; job-progress.tsx:109; JobLauncher unmounts on finish; jobs.result unused) — check-access report, reopened count, Part B, html_errors, skipped items invisible. Show result.message/lines, history "Kết quả" column, keep finished panel until closed.
- W2 collection page 250–440 ms, 1.99 MB for 1,240 products; N+1 3 queries/product (product-view.ts:54,55,62), view built for all products though 100 shown; rows duplicated with shown_rows, image-row detail duplicated, rule_text per row, thumbs/images/description_text. Batch preload by handle IN (...), lazy detail, slim payload; dashboard.ts:27 / mismatches.ts:20 O(n²) spread → push.
- W3 lib/season/panel.ts:31 ensureCalendar does network + writes holidays/meta during dashboard render; read cache only, show "Lịch lễ cũ" + JobLauncher for the holidays job.
- W4 components/features/shared/autosave-note.tsx:45 unmount clears debounce without flushing → note lost on virtualised unmount; flush on unmount.
- W5 lib/jobs/run-inline.ts:13,55 WORKER_FRESH_MS 30 s vs worker 10 min; long Odoo parse can stall heartbeat → CLI takes over a live worker; raise to 2–3 min or parse in worker_thread.
- W6 GET jobs routes unguarded; POST /api/jobs doesn't require application/json; body size checked after request.text() (jobs route.ts:30, api-boundary.ts:38) → check content-length first.
- W7 read-then-write transactions deferred (signoff/reviews.ts:61, signoff/reopen.ts:29, api/reviews/bulk/route.ts:25) → BUSY_SNAPSHOT 500 under worker writes; use { behavior: 'immediate' }.
- W8 app/api/rules/route.ts:20 error map keyed by raw e.file; normalise path separators like data-status.ts (Windows).

## Suggestions
S1 duplicate pages glob in vitest.required.ts; S2 holiday providers log 429s into the lovepop evidence log (pass rateLimitLog: null); S3 CLI vs web odoo-load payload normalisation for duplicate detection; S4 check-access secret header note; S5 Odoo source selection vs newer hand-dropped file; S6 migration rerun: newer-wins strict > and meta source-wins can move catalog_refreshed_at back; S7 upload sr-only input focus; S8 Excel download links lack pending/toast; S9 banner reads whole 429 log each navigation; S10 pruneBackups text sort; S11 markDone ignores skipped.

## Tester (same group) additions
migrate-python rerun after app scans overwrote 1071 check_results; CONSTRUCTOR_URL hard-coded (no env override).
