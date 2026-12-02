# Data snapshot (2026-12-02)

Two SQLite databases of the old Python tool, gzip-compressed. Not part of `main`; this branch only exists to carry them to another machine.

| File | What it is | Used by |
|---|---|---|
| `audit.db.gz` | The real `lovepop-pdp-audit/data/audit.db` (collections, products, check results, reviews) | `npm run db:migrate-python` to import into the new app |
| `python-golden-copy.db.gz` | The golden snapshot the E2E and parity tests read | `E2E_PYTHON_DB=... npm run test:e2e` |

Restore:

```bash
git fetch origin data-snapshot
git show origin/data-snapshot:data-snapshot/audit.db.gz | gunzip > audit.db
git show origin/data-snapshot:data-snapshot/python-golden-copy.db.gz | gunzip > python-golden-copy.db
```
