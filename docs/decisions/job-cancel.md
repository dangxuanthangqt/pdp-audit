# Cancelling background jobs

Status: decided 2026-12-03 (plan `261203-0211-cancel-background-jobs`). Code: `lib/jobs/cancellable.ts`, `lib/jobs/cancel-job.ts`, `app/api/jobs/[id]/cancel/route.ts`, `components/shell/cancel-job-button.tsx`.

## Not in the Python original

The Python tool has no way to cancel a job. This is an operations feature of the web app, not a business rule: it never changes what a check, a scan or a catalog read produces, only whether a job that the user no longer wants keeps blocking the queue (the worker runs one job at a time, and a scan can take an hour or two). So it does not conflict with the "port the business logic 1:1" rule and needs no parity run. For the same reason it is a pointer, not a deviation, in `python-deviations.md` (entry 21).

## Decisions

- **No new status.** A cancelled job is `status = 'failed'` with `error = 'cancelled'` (the way `cancelImpactJob` already ended an impact job). No migration; the UI shows "Đã huỷ" instead of "Thất bại" (`isCancelledJob`).
- **Which jobs.** A queued job of any type. A running job only for `catalog`, `scan`, `check`, `season`, `image-prepare`: they save what they read in small steps and look at the stop signal whenever they report progress. Not while running:
  - `odoo-load`, `image-import`: one write transaction; stopping in the middle is not possible and the transaction is the thing that keeps the data whole.
  - `check-access`, `holidays`: short, nothing to gain.
  - `rules-impact`: ended by discarding its draft.
  The button is hidden for these and the API answers 409.
- **API.** `POST /api/jobs/:id/cancel` (same cross-site guard as the other job routes): 200 `{job}`, 404 unknown id, 409 already finished or not cancellable, 400 bad id. It is one conditional `UPDATE ... WHERE id = ? AND (status = 'queued' OR (status = 'running' AND type IN (...)))`, so a job that finished a moment ago is never overwritten.

## How a running job stops

The stop is cooperative; nothing kills the worker.

1. The UPDATE above marks the row `failed` / `cancelled`.
2. Every write the worker makes to a running job is `WHERE status = 'running'` (`lib/db/jobs-repo.ts`). At the next progress report the write touches 0 rows, so the progress callback throws `JobStopped` and the handler unwinds. The 10 s heartbeat also notices the 0 rows and aborts the job signal, but only some code reads that signal (the progress callbacks, the per-PDP scan loop, the image notifier); the HTTP client and the check step do not. So a handler stops at its **next progress report**, not instantly.
3. Whatever the handler ends with (result or error) is written with the same condition, so it touches 0 rows and cannot overwrite `cancelled`; the worker only logs it.
4. `runJob` is awaited inside the poll tick, so the next queued job is claimed only after the old handler has stopped. Two jobs never overlap, and the UI shows "Đang dừng…" until the worker has stopped.

Handlers write in short transactions, so a stop leaves no half-written data: a scan saves one product (PDP) at a time, a catalog read writes its data as one block after the fetch (a stop during the fetch writes nothing). What was saved before the stop is kept; running the job again continues from the cache.

## Known limits

- A stop takes effect at the next progress report. It can therefore take longer than a few seconds: during a 429 back-off (15 to 60 s wait inside the HTTP client) and during the final check step of `scan`, `season` and `check` (`checkCollection` is synchronous and reports no progress). The check step still saves its results after the row reads "Đã huỷ"; the next queued job starts only when it has ended. The UI says "stops when the current step ends" and keeps the "Đang dừng…" row for up to `STOP_GRACE_MS` (75 s) so it does not look finished while the worker is still busy.
- Making the HTTP wait and the check step stoppable (pass `ctx.signal` into the sleep and between areas) is a possible follow-up, not done here.

## Left out on purpose

A separate `cancelled` status (needs a migration), cancelling `odoo-load` / `image-import` mid-way, bulk cancel, resuming a cancelled job.

## Tests

`tests/unit/jobs-extra/{cancel-job,job-cancel-route}.test.ts` (backend), `tests/unit/worker/cancel-running-job.test.ts` (the worker stops a running job), `tests/unit/ui/{global-job-strip-cancel,cancel-job-client-and-queue-dialog,cancelled-job-display}.test.ts` (UI), `tests/e2e/job-cancel.spec.ts` (waiting job, whole path).
