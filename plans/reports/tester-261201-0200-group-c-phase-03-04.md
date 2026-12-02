# Tester — group C (phase 03 + 04), HEAD 503b0ff

Fresh CI-style clone (no large/): npm ci 0; typecheck 0; lint 0; npm test ×2 0 (3096 passed, 7 skipped — local-fixture/env gates); build 0; check:port-map 0 (249/249); test:parity 0 (1646 passed, 4 skipped); test:ported 1 (expected) — 67 failures, all NotImplementedYet: phase 05 54, 06 8, 09 5; identical across 2 runs.
Green ported groups: price 66, naming 75, description 9, parse 8, odoo 8, storefront 12 (+12 extra).

Original working copy (with large/): test:parity 0 — products 8257, rows 140,369, diffs 0, missing 0, extra 0. With PARITY_PYTHON_DB (pristine snapshot, sha256 vs large/MANIFEST ok): 1650/1650, 140,369 rows, 0 diffs. git status clean after runs (reports in gitignored tests/parity/out/).

Network: no real requests; fakes on *.test hosts.
Flakiness: none.
Concern: full-set parity / golden HTML / Odoo / spelling-full skip silently in CI (no large/); only the sample is CI-enforced. Open: nightly CI with restored large/?
