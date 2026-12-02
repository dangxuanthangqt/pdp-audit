# Tester — group D (phase 05 + 06 + 08), HEAD e62d755

CI-style clone: npm ci 0; typecheck 0; lint 0; npm test ×2 0 (3546 passed, 16 skipped, identical); build 0; check:port-map 0 (249/249); test:parity 0 (1647); test:ported 1 — exactly 8 failures, all NotImplementedYet in lib/image-check (phase 09).

Real-data smoke (fresh clone, temp PDP_DATA_DIR, PDP_HOLIDAYS_OFFLINE=1):
- migrate-python: collections 577, products 8257, collection_products 6395, odoo 19199, check_results 26877, image_checks 742, reviews 271, signoffs 0, holidays 148; review sample 20/20; 0 orphans.
- backup during a running worker job: integrity ok (94 MB).
- 10 pages → 200, no error boundary; /collections/holiday-card-packs 1.1 MB HTML.
- Offline scan holiday-card-packs via CLI: job done, storefront_requests 0; fetch guard log 0 lovepop/shopify (Constructor answered by a local stub).
- SIGKILL worker mid-job → restart marks job failed "worker restarted", not re-claimed.

Origin matrix (POST /api/reviews, /api/signoffs, /api/jobs): Origin 127.0.0.1 → 403 "Cross-site request refused." regardless of Host; Origin localhost → 200 (jobs 400 body validation). CONFIRMED bug, no test covers it.

Concerns: (1) origin 403 — high; (2) migrate-python rerun overwrites app-side rows (check_results update 1071, collections 1) after a scan — medium; (3) CONSTRUCTOR_URL hard-coded, no env override → offline scan not testable end-to-end without network stub — medium; (4) 6 moderate npm audit — low.
Note: a next-server (pid 33740, port 3917) was running from the original working copy (left by the phase 08 browser pass); not touched.
