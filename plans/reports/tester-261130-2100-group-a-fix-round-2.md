# Tester — group A fix round 2 (HEAD d375e45)

Fresh clones of HEAD and 20aae6b in scratchpad. No implementation files edited.

| Step | Exit | Result |
|---|---|---|
| npm ci | 0 | warnings only: eslint peer conflict, 6 moderate audit (dev tooling / exceljs uuid) |
| typecheck / lint | 0 / 0 | clean |
| npm test ×3 | 0,0,0 | 65/65 each, no flake |
| build | 0 | no warnings |
| db:migrate fresh + re-run | 0 / 0 | idempotent |
| old-schema DB (from 20aae6b) → HEAD migrate | 1 | "incompatible pre-release schema … back it up and delete it (also -wal/-shm)"; DB sha256 unchanged |

Schema (sqlite3): products PK handle (+ix sku); check_results PK (handle, check_item); image_checks PK handle; reviews PK (product_key, check_item); signoffs PK sku; collection_products PK (collection, handle); integrity ok; WAL.

Worker: noop → done; 2nd worker exit 1 with pid, heartbeat age, clear-lock SQL; SIGINT idle → exit 0, lock released; SIGINT mid-job → job failed "stopped", exit 0.

Failures: none.

Concerns (low): misleading log line when stopping mid-job ("ended with … no longer running"); Windows smoke + remote CI deferred by user; coverage not measured.
