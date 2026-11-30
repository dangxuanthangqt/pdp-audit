# Deliberate deviations from the Python tool

Status: recorded 2026-11-30 (group D fix round). Python is the authority for business behaviour; each entry below is a
user decision to behave differently, with where it lives and how it is tested. Python quirks kept or dropped for parity
are listed separately in `python-bugs-found.md`; changed ported test assertions in `_deviations` of `tests/port-map.json`.

## 1. Holiday calendar refresh is a job, not part of the dashboard render (user decision 2)

| | |
|---|---|
| Python | `seasons.panel` calls `holidays.ensure_calendar` while it renders the dashboard: a stale calendar (never fetched, `calendar_max_age_days` = 7 or more days old, or a needed year missing) is fetched from Google / Hebcal / Nager during the page request and written to `holidays` and `meta` |
| Port | A page render only reads the cache. `lib/season/panel.ts` returns `calendar_stale` (same rule, `calendarStale` in `lib/season/holidays.ts`); the dashboard shows "Lịch lễ cũ" with the button that queues the `holidays` job (`components/features/season/season-panel.tsx`). Only a caller that passes `providers` explicitly (tests, the ported `test_dashboard_panel_offline`) still gets Python's refresh-when-stale |
| Why | A page request must not wait on three outside services or write the database; the worker owns network work and its errors are shown in the job result |
| Tests | `tests/unit/season-extra/season-panel-reads-cache.test.ts`, `tests/unit/pages/season-panel-stale-calendar.test.ts` |

## 2. Migrating the Python database again over data the new app wrote (user decision 1)

| | |
|---|---|
| Python | No equivalent: the cutover copy (`npm run db:migrate-python`, `scripts/migrate-from-python.ts`) is new. Before this decision a rerun copied Python's rows over the target: after a scan in the new app it put back Python's older results (1,071 `check_results` on the tester's run) and could move `catalog_refreshed_at` backwards; a review with the same `updated_at` on both sides was taken from Python |
| Port | A target holding data the new app wrote is refused (exit 2, nothing changed) unless `--force`: any `jobs` row (every scan, check, catalog refresh and Odoo load is a job), a review that Python does not have, that is newer than Python's or flagged "rule wrong", a Done sign-off that Python does not have or that is newer (`lib/migrate/app-written-data.ts`). `--dry-run` lists that data instead of refusing. A write into a target with data always takes a `VACUUM INTO` backup first. Reviews and sign-offs keep the target row unless the source row is strictly newer (ties: target wins). `meta` keys move in freshness groups (`META_FRESHNESS` in `lib/migrate/migration-tables.ts`: catalog, collections, Odoo load, holidays, home-page links): a group keeps the target's values unless the source's stamp is later, so a stamp never goes backwards |
| Why | The migration exists to bring Python's work over once; a rerun must not silently undo work done in the new app |
| Tests | `tests/unit/migrate-extra/migrate-guard-app-data.test.ts`; the earlier newer-review case in `migrate-from-python.test.ts` now needs `force` |

## 3. Every request must name this machine in its Host header (user decision, group D follow-up)

| | |
|---|---|
| Python | The FastAPI app bound to 127.0.0.1 answers pages and API whatever `Host` a request carries, so a DNS-rebinding page could read the server-rendered pages (product data, notes) |
| Port | `proxy.ts` runs before every request (pages, RSC fetches, static files, API; no exclusions) and answers a plain-text 403 unless `Host` is `127.0.0.1`, `localhost` or `[::1]` with any port (`lib/http/loopback-host.ts`, shared with the API guard). API routes additionally require a same-host `Origin` and refuse `Sec-Fetch-Site: cross-site` (`lib/jobs/request-guards.ts`) |
| Why | No login: being reachable only as localhost is the app's only access control |
| Tests | `tests/unit/jobs-extra/page-host-proxy.test.ts`, `tests/unit/jobs-extra/request-guards-host-origin.test.ts`; curl against `next start --hostname 127.0.0.1` |
