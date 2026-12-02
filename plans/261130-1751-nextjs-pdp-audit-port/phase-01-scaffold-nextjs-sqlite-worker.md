---
phase: 1
title: "Scaffold Next.js + SQLite (WAL) + worker skeleton"
status: completed
priority: P1
effort: 6h
depends_on: []
parallel_group: A
test_policy: "Vitest cho db/claim (red-first); smoke install trên Windows là gate"
---

# Phase 01 — Scaffold Next.js + SQLite + worker skeleton

> **Trạng thái: completed.** Windows smoke + remote CI deferred by user — gate carried to phase 10.

## Context Links
- Bản vẽ: mục "Database: 12 bảng", "Cấu trúc dự án", "Tổng quan"
- Python schema: `lovepop-pdp-audit/audit/db.py` (+ `holidays.py` `ensure_schema`)
- Token: `design-system/pdp-audit/tokens.css`, `color-tokens.md`
- Readiness report F1 (CSV doanh thu không được lên git)

## Overview
Dựng khung `pdp-audit-web/`: Next.js App Router + TS, Drizzle + better-sqlite3 (WAL, busy_timeout), schema đầy đủ, worker process riêng claim job nguyên tử, script lint/typecheck/test/CI, git init. Không có logic nghiệp vụ.

## Key Insights
- `pdp-audit-web/` đã có `scripts/python/`, `tests/fixtures/`, `assets/` từ phase 00 (chạy song song) → **không** dùng `create-next-app` vào thư mục không rỗng; scaffold vào thư mục tạm rồi chuyển file, hoặc tạo tay `package.json`.
- Node LTS: Node 26 thành LTS 10/2026 nhưng chưa chắc có prebuilt better-sqlite3 cho win-x64; Node 24 + better-sqlite3 ^12 có prebuilt → **pin Node 24** (`.nvmrc`, `engines`, `packageManager`). Mac dev đang có v24.14.1.
- Next.js phải để better-sqlite3 ngoài bundle: `serverExternalPackages: ['better-sqlite3']`, route handler `runtime = 'nodejs'`.
- Một connection mỗi process; cache trên `globalThis` để HMR không mở chồng.
- Python có thêm bảng `holidays` (cache lịch lễ) → schema mới có **13 bảng**: 12 bảng bản vẽ + `holidays`. Bỏ `sku_revenue_monthly`, `collections.published_at` (được phép đổi).
- Khoá theo SKU: cột khoá `sku` chứa `product_key` = SKU, fallback handle khi không có SKU (giống `signoff.product_key`).

## Requirements
- Functional: `npm run dev` (web :3000) + `npm run worker` chạy song song; worker claim job `noop` từ bảng `jobs`, ghi heartbeat, chuyển done.
- Non-functional: WAL + `busy_timeout=5000` + `foreign_keys=ON` + `synchronous=NORMAL`; mọi truy vấn qua Drizzle (raw SQL chỉ cho pragma, VACUUM INTO, claim nếu Drizzle builder không diễn đạt được subquery); `npm ci` chạy được trên Windows không cần build tool.

## Architecture
Schema (`lib/db/schema/*.ts`, tách theo nhóm, mỗi file <200 dòng):
- `products`: `sku` PK, `handle` UNIQUE, shopify_id, title, `price_cents` + `price` (REAL, giữ giá trị gốc cho fingerprint), compare_at, available, variant_count, product_type, tags JSON, description_html/text, cover/inside/front text, image_urls JSON, shopify_updated_at, json_fetched_at, last_seen_at, flash_sale (NULL = chưa biết), flash_sale_metafield, metafields JSON, personalize, html_fetched_at, html_error, fingerprint.
- `collections` (handle PK, title, shopify_id, reported_count, product_count, constructor_id, grid_count, shopify_count, grid_error, on_site, listed_at, members_refreshed_at, last_scanned_at, shopify_updated_at)
- `collection_products` (collection, sku, position, source) PK(collection, sku)
- `collection_children` (parent, child, position, label, source, refreshed_at)
- `odoo_products` (sku PK, configuration, product_type, active_online, data JSON) · `odoo_imports` (id, stored_path, original_name, export_date, uploaded_at, row_count, active_online_count, warnings JSON, status `valid|rejected`, loaded_at)
- `check_results` (sku, check_item, site_value, rule_text, status, reason, basis JSON, detail JSON, checked_at) PK(sku, check_item)
- `image_checks` (sku PK, handle, result JSON, fingerprint, checked_at, model_note, prompt_version, feedback JSON)
- `reviews` (product_key, check_item, review_status, note, status_at_review, rule_wrong, reviewer, updated_at) PK(product_key, check_item)
- `signoffs` (sku PK, done_at, note, fingerprint_hash, snapshot, reopened_at, reopen_diff)
- `jobs` (id, type, status `queued|running|done|failed`, payload JSON, progress_current, progress_total, progress_message, created_by, created_at, started_at, heartbeat_at, finished_at, error, result JSON)
- `meta` (key PK, value) · `holidays` (giống Python, PK có `source`)

Claim (worker/claim.ts):
```sql
UPDATE jobs SET status='running', started_at=?, heartbeat_at=?
WHERE id = (SELECT id FROM jobs WHERE status='queued' ORDER BY id LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM jobs WHERE status='running')
RETURNING *;
```
Worker: poll 2 s; heartbeat 10 s; khi khởi động: job `running` có heartbeat > 60 s → `failed` ("worker restarted"). Handler registry `Record<JobType, Handler>` — phase 05/09 đăng ký handler.

## Related Code Files
Tạo (owner 01): `package.json`, `.nvmrc`, `.npmrc`, `tsconfig.json`, `next.config.ts`, `drizzle.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `.env.example`, `lib/db/{client,pragmas,paths}.ts`, `lib/db/schema/{catalog,odoo,results,review,jobs,meta}.ts`, `lib/db/migrations/**`, `worker/{index,claim,handler-registry}.ts`, `app/layout.tsx` (stub, phase 07 thay), `app/page.tsx` (stub), `app/api/health/route.ts`, `.github/workflows/ci.yml`, `docs/dev-setup.md`, `tests/unit/db/*.test.ts` (claim/heartbeat — không thuộc test port).

## Implementation Steps
1. `git init` trong `pdp-audit-web/`; `.gitignore`: `node_modules/`, `.next/`, `data/`, `ai-queue/`, `.env*` (trừ `.env.example`), `tests/fixtures/golden/large/`, `**/metrics/`, `*.csv` trong data, `playwright-report/`, `test-results/`.
2. `package.json` tạo tay; deps: next, react, react-dom, drizzle-orm, better-sqlite3@^12, zod, yaml, exceljs, cheerio, @tanstack/react-table, @tanstack/react-virtual, lucide-react; dev: typescript, drizzle-kit, vitest, @playwright/test, tsx, eslint, @types/*. Pin version chính xác (không `^` cho better-sqlite3 sau khi verify).
3. `next.config.ts`: `serverExternalPackages: ['better-sqlite3']`.
4. `lib/db/paths.ts`: `DATA_DIR` = env `PDP_DATA_DIR` ?? `<root>/data` (dùng `path.join`, không hard-code `/`).
5. `lib/db/client.ts`: mở DB, áp pragma, cache `globalThis`; export `db` (Drizzle) + `sqlite` (raw cho pragma/VACUUM).
6. Viết schema 13 bảng + index (`products.handle`, `collection_products.sku`, `check_results.status`, `jobs.status`); `drizzle-kit generate` → migration SQL commit; `npm run db:migrate`.
7. Test red-first: claim đồng thời 2 connection → chỉ 1 job nhận; job running quá hạn → failed khi start; WAL bật (`PRAGMA journal_mode` = `wal`).
8. Worker skeleton + handler `noop`; script `npm run worker` = `tsx worker/index.ts`; graceful SIGINT/SIGTERM (đánh dấu job đang chạy failed "stopped").
9. Scripts: `dev`, `worker`, `build`, `start`, `lint`, `typecheck`, `test` (Vitest, chỉ suite trong `vitest.required.ts`), `test:ported` (mọi suite), `test:parity`, `test:e2e`, `db:migrate`, `db:backup` (placeholder phase 06).
10. CI `.github/workflows/ci.yml`: matrix `ubuntu-latest` + `windows-latest`, Node 24: `npm ci`, lint, typecheck, test, `next build`.
11. **Windows smoke** (gate): trên máy/VM Windows hoặc CI windows: `npm ci` không gọi node-gyp, mở DB WAL, worker claim `noop`. Ghi kết quả vào `docs/dev-setup.md`.
12. `.env.example`: `PDP_DATA_DIR`, `LOVEPOP_BASE_URL`, `CF_SECRET_HEADER_NAME`, `CF_SECRET_HEADER_VALUE` (để trống), `PDP_TIMEZONE`.

## Todo List
- [x] git init + .gitignore (loại data/, ai-queue/, .env, node_modules, CSV doanh thu)
- [x] package.json + Node 24 pin (next 16.4.6, TS 6.0.3, better-sqlite3 13.2.0 pin chính xác)
- [x] Drizzle schema 13 bảng + migration (+ `__drizzle_migrations`)
- [x] DB client WAL/busy_timeout + test
- [x] Worker claim/heartbeat/stale-recovery + test (recovery chỉ lúc khởi động, có singleton lock)
- [x] Scripts + CI (mac/ubuntu/windows): workflow đã có; chưa chạy remote (gate phase 10)
- [ ] Windows smoke install pass — deferred by user, chuyển sang phase 10

## Success Criteria
- `npm ci && npm run typecheck && npm run lint && npm test && npm run build` xanh trên ubuntu + windows CI.
- Test claim: 100 vòng 2 worker giành 1 job → luôn đúng 1 người nhận.
- `git status` không hiện `data/` hay file `.csv` nào.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| better-sqlite3 không có prebuilt cho Node/Windows đang pin | TB | Cao | Gate bước 11 ngay ngày đầu; dự phòng: `node:sqlite` (built-in Node 24) hoặc libsql driver của Drizzle |
| `SQLITE_BUSY` khi web + worker cùng ghi | TB | TB | WAL + busy_timeout; transaction ngắn; worker ghi theo lô nhỏ |
| HMR mở nhiều connection | Cao | Thấp | cache `globalThis` |
| Drizzle không diễn đạt subquery claim | Thấp | Thấp | dùng `sql` template của Drizzle, có test |

## Security Considerations
`.env` gitignored; secret header Cloudflare chỉ đọc từ env, không log. Không auth (single user, localhost) — bind `127.0.0.1`.

## Next Steps
Mở khoá phase 02 (cần tests/ + rules dir) và phase 07 (UI shell).

## Kết quả và sai lệch đã ship (30/11)
- Đã xác minh (tester + reviewer-261130-2100, ở d375e45): `npm ci` không chạy node-gyp; typecheck, lint, test 65/65 (3 lần xanh), build exit 0 không cảnh báo; migrate chạy 2 lần idempotent; worker noop → done; SIGINT lúc rảnh thoát sạch; SIGINT giữa job → job `failed` "stopped"; worker thứ hai bị từ chối; `git status` sạch, không track `data/`, `.env*`, `large/`, CSV.
- Lưu ý: kiểm chứng gần nhất là d375e45. HEAD dcd5a78 (theo brief) chưa có báo cáo kiểm chứng riêng; controller cần xác nhận không có thay đổi ngoài d375e45.
- **Gate chuyển sang phase 10:** Windows smoke install (npm ci không node-gyp, worker claim noop, SIGINT); CI remote ubuntu + windows-latest; Ctrl+C / đóng console trên Windows.
- **Sai lệch đã ship so với plan:**
  - better-sqlite3 13.2.0 (prebuilds nằm trong npm pkg, không có thư mục build) + `.npmrc` `ignore-scripts=true`. Plan ghi `^12`. Hệ quả: hook pre/post và postinstall tương lai bị bỏ qua im lặng.
  - Next 16.4.6, TypeScript 6.0.3.
  - `products` PK = handle; `sku` nullable, có index.
  - `check_results` PK (handle, check_item); `image_checks` PK handle.
  - `reviews.product_key` và `signoffs.sku` = sku hoặc handle (như Python).
  - Timestamp: giờ local naive, `isoformat(seconds)`, qua `lib/db/time.ts` `nowIso()`.
  - `odoo_products.data_types`: tên kiểu Python `int/float/str/bool/None`, key theo path (`components[0].qty`).
  - Singleton worker lock trong `meta`; recovery chỉ lúc khởi động.
  - Migrate từ chối schema không tương thích (`IncompatibleSchemaError`), không bỏ qua im lặng.
  - `.gitattributes`: `lib/db/migrations/** text eol=lf`.
  - Golden sample phân tầng: 111 sp, 52 cặp check×status (18 FAIL, 19 MANUAL, 2 NO_REFERENCE).
  - Token public trong HTML fixture đã scrub thành placeholder; manifest tách committed (66 file) và `large/` (gitignored).
- **Còn mở, theo phase:** R1 → phase 05; R2, R3, N10 → phase 06; R4, R5, R6, eslint peer conflict, N8 → phase 10.
