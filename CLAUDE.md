# PDP Audit

Next.js app + background worker (SQLite, no other services) that checks lovepop.com product pages against Odoo data. It only reads the site. Runs on `127.0.0.1` only.

## Running it on a machine (production)

When asked to set up, run or deploy the app, **read `docs/production-runbook-for-ai-agents.md` first and follow it in order.** It has the exact commands and the result each one must give.

Rules you must not get wrong:

1. **Seed gate before start.** Run `npm run db:migrate` and read its `Rules:` line, then `npm run rules:export -- --out data/rules-check.json` (must exit 0). Do not start the services until both pass. `npm run start:all` also seeds an empty database first and refuses to start (exit 1, "nothing was started") when there are no rules; older builds do not, so keep the gate.
2. **Never delete or overwrite `data/`** (real review data) unless the runbook says that exact case is safe. A database that already holds rules is never reseeded; a new machine should restore the latest backup instead.
3. **Never commit** `.env.local`, `*.db`, `*.xlsx` or `data/`. Never print `CF_SECRET_HEADER_*`.
4. Node must be **24.x**. After every `git pull` or branch change: `npm ci`, `npm run db:migrate`, `npm run build` (`start:all` does not rebuild an existing build).

## Developing

Setup, tests and architecture: `docs/dev-setup.md`, `docs/setup-on-another-machine.md`. Users' guide: `README.md`.
