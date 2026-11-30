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
