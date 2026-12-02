---
phase: 5
title: "Worker jobs: catalog, scan online/offline, season, holidays, check-access + CLI"
status: completed
priority: P1
effort: 12h
depends_on: [3, 4]
soft_depends_on: [6]   # bước 7 (reopen Done + image staleness) cần lib/signoff
parallel_group: D
test_policy: "red-first: làm xanh test port test_live_grid, test_bubbles, test_data, test_seasons; test job bằng fetch giả"
---

# Phase 05 — Worker jobs, scan, season, CLI

## Context Links
- Python: `audit/data.py` (refresh_collections, refresh_site_links, refresh_children, refresh_catalog, live_grid, refresh_members, members_offline, scan_collection), `audit/pipeline.py`, `audit/holidays.py`, `audit/seasons.py`, `audit/cli.py`, `audit/web/jobs.py`
- Config: `config/{seasons,collection_children,settings}.yaml`; docs `docs/business-rules/SEASONS.md`
- Bản vẽ: "Luồng 1: scan một collection" (6 bước), "Các job khác", "Season"

## Overview
Đăng ký handler cho worker (skeleton phase 01) và port các luồng dữ liệu: refresh catalog, scan collection (online/offline), season Part A/B, lịch lễ, kiểm tra truy cập. Thêm API tạo job/hỏi tiến độ/upload Odoo và `scripts/cli.ts` cho Claude Code + dev.

## Key Insights
- Scan 6 bước: (1) HTML trang collection → grid id + bubble (offline: bỏ, grid id từ tham số/config); (2) Constructor list+thứ tự + Shopify membership → cờ `both|grid_only|shopify_only|shopify`; (3) PDP HTML → Flash Sale + Personalize (offline: giữ giá trị cũ/NULL); (4) nối Odoo; (5) 17 check; (6) fingerprint → mở lại Done + diff, ảnh đổi → PENDING.
- `PDP_HTML_MAX_AGE` = 2 giờ; chỉ fetch PDP cho collection đang scan, không bao giờ toàn site.
- Odoo: đầu mỗi job catalog/scan/season, nếu có `odoo_imports` valid mới hơn `meta.odoo_loaded_at` → load (giống `load_odoo(force=False)`).
- Season refresh nhẹ: Part A đọc grid Constructor (`shopify=False`); Part A cũ >24 h đọc lại trước khi tính Part B; Part B từ catalog; mở PDP chỉ khi Flash Sale chưa biết **và** price FAIL/MANUAL; catalog chỉ build khi thiếu.
- Mọi `RateLimited` → job `failed` với `RATE_LIMIT_MESSAGE`; phần đã đọc vẫn lưu (ghi theo từng sp, transaction ngắn).
- `check-access`: Python gọi PowerShell để so → Node: 1 request bằng client của tool + 1 request bằng `powershell Invoke-WebRequest` (Windows) / `curl` (mac), kèm tuổi file Odoo.
- Múi giờ: cửa sổ 90 ngày + ngày lễ tính theo `PDP_TIMEZONE` (mặc định TZ máy, giống Python) — không phụ thuộc UTC của server.
- CLI chạy cùng hàng đợi: enqueue job; nếu không có worker heartbeat <30 s thì tự claim và chạy in-process → vẫn đảm bảo 1 job mỗi lúc.

## Requirements
- Job types: `catalog`, `scan` (payload `{handle, offline, gridId?}`), `season` (`{occasion}`), `holidays`, `check-access`. (`image-prepare`, `image-import` ở phase 09.)
- Tiến độ: `progress_current/total/message` cập nhật ≤ mỗi sp; GET `/api/jobs/:id` đọc trạng thái (UI poll 2 s).
- `POST /api/jobs` validate payload bằng Zod; từ chối khi đã có job cùng type+payload đang queued/running.
- `POST /api/sources/odoo/upload` (multipart): lưu `data/odoo/uploads/<timestamp>-<name>.xlsx`, chạy `xlsx-archive-guard`, rồi enqueue job `odoo-validate` (quyết định W1: worker validate, web không parse). Ghi `odoo_imports` khi job xong. Không parse workbook trong request.
- CLI lệnh: `odoo`, `collections`, `refresh-catalog`, `scan -c <h> [--offline] [--grid-id <id>]`, `check -c <h>`, `status`, `check-access`, `export` (gọi lib phase 06), `image-status|image-batch|image-import` (phase 09 đăng ký).

## Architecture
```
UI ─POST /api/jobs─► jobs(queued) ◄─claim─ worker/index.ts ─► handler-registry
                                                    ├ catalog.ts → lib/scan/catalog (collections, site links, products.json ×34, manual children)
                                                    ├ scan.ts → lib/scan/scan-collection (6 bước) → lib/checks/runner → lib/signoff/reopen (06)
                                                    ├ season.ts → lib/season/{seasons, part-a-b}
                                                    ├ holidays.ts → lib/season/holidays (Google ICS → Hebcal → Nager SG → Rule)
                                                    └ check-access.ts
UI ─GET /api/jobs/:id (2 s)─► progress
scripts/cli.ts ─► enqueue | run-inline (claim) ─► cùng handler
```

## Related Code Files
Tạo (owner 05): `worker/jobs/{catalog,scan,season,holidays,check-access}.ts`, `lib/jobs/{enqueue,job-types,progress,run-inline}.ts`, `lib/scan/{catalog,site-links,bubbles,live-grid,members,members-offline,scan-collection,product-store,odoo-load}.ts`, `lib/season/{holidays,holiday-providers,ics-parse,date-rules,seasons,part-b,panel}.ts`, `scripts/cli.ts`, `scripts/cli/{commands-data,commands-scan,commands-season,commands-access}.ts`, `app/api/jobs/route.ts`, `app/api/jobs/[id]/route.ts`, `app/api/sources/odoo/upload/route.ts`, `app/api/sources/rate-limit-log/route.ts`.
Sửa: `worker/handler-registry.ts` (chỉ thêm dòng đăng ký — báo owner 01).

## Implementation Steps
1. `lib/jobs`: enqueue (dedupe), progress helper, run-inline; test.
2. `lib/scan/product-store.ts`: upsert JSON fields (giữ `shopify_updated_at` cũ khi `.js` không có — như `COALESCE`), update HTML fields, ghi `handle` làm PK; `sku` = SKU thật của variant hoặc NULL (chuỗi rỗng → NULL). Không bao giờ ghi product key vào `sku`.
3. Catalog: collections.json → `collections`; home page → `on_site` (đọc lỗi/rỗng giữ dấu cũ); products.json 34 trang (1,5 s/trang); `meta.catalog_refreshed_at`, `catalog_count`; manual children từ YAML.
4. Live grid + members (online) và members-offline; xanh test port live_grid/bubbles/data.
5. `scan-collection.ts` 6 bước, ghi `collections.last_scanned_at`, `grid_error`, `constructor_id`.
6. Season + holidays: port provider theo thứ tự, cache `holidays` table, Part A match keyword, Part B, panel 90 ngày; xanh test seasons (cố định `today`, TZ).
7. Nối `lib/signoff/reopen.ts` (phase 06) vào cuối scan + đánh dấu image stale (dùng fingerprint phase 09/02) — làm sau khi 06 xong.
8. check-access job.
9. API jobs + odoo upload + rate-limit-log; test route handler.
10. CLI + thêm suite vào `vitest.required.ts`.

## Todo List
- [x] lib/jobs + API jobs
- [x] Odoo upload + load đầu job
- [x] Catalog job
- [x] Scan online/offline (6 bước)
- [x] Season + holidays
- [x] check-access
- [x] Reopen Done tích hợp (sau 06)
- [x] CLI

## Kết quả đã ship (group D, 01/12)
Nguồn: tester-261201-0500, reviewer-261201-0530 (REWORK; C1 và W1, W5 đã sửa trong code), số liệu do user báo cáo. Đối chiếu code: `lib/jobs/request-guards.ts`, `lib/jobs/run-inline.ts`, `lib/ui/job-result.ts`, `worker/jobs/odoo-load.ts`, `lib/scan/check-collection.ts`, `lib/scan/catalog.ts:56-57`, `lib/jobs/job-deps.ts`.
- Scan offline `holiday-card-packs`: 0 request tới lovepop.com và shopify (`storefront_requests` 0; log fetch guard 0). Constructor trả lời từ stub local.
- 429 giữa scan → job `failed` với `RATE_LIMIT_MESSAGE`; sản phẩm đã đọc vẫn trong DB; UI giữ kết quả cũ.
- Kill worker giữa job → khởi động lại → job `failed` "worker restarted", không được claim lại.
- Upload Odoo: lưu `data/odoo/uploads/`, qua `xlsx-archive-guard`, enqueue `odoo-load`; worker validate và load, có crash marker.
- Follow-up group C (đã đối chiếu code): `keyMissing` hoặc 0 sp → `CatalogRefreshFailed`, không cập nhật `catalog_refreshed_at`; một PoliteClient mỗi job; `isValidHandle` ở API; `reopenChanged` nối cuối scan; `storefront-polite-client` có trong `vitest.required.ts`.
- Test port live_grid, bubbles, data, seasons xanh (required 3546 pass, 16 skip, ổn định qua 2 lần chạy).

**Sai lệch so với plan (lý do → chi phí):**
- Job upload là `odoo-load` (validate + load một job), không tách `odoo-validate` như plan. Chi phí: không đáng kể.
- Holiday refresh chạy như job `holidays`, dashboard chỉ đọc cache (user quyết định). Chi phí: phải bấm refresh để có lịch mới.
- check-access dùng `curl` trên mac; nhánh PowerShell (Windows) chưa chạy thật → chuyển phase 10.
- Item Shopify lỗi: bỏ qua và báo cáo, không dừng job (skip-and-report). Chi phí: sp lỗi chờ lần chạy sau.
- `metafields` không phải object → lỗi riêng từng sp. Chi phí: không đáng kể.
- Chọn file Odoo mới nhất theo mtime. Chi phí: file chép tay có mtime cũ hơn sẽ bị bỏ qua (reviewer S5, mở).
- `HandlerRegistry` kiểu `Partial`. Chi phí: không có lúc chạy; kiểm tra đăng ký đầy đủ phải làm trong test.

**Mở (không chặn 05):** S5 nguồn Odoo; tester "CONSTRUCTOR_URL cố định, không có env" → phase 10 (test seam).

## Success Criteria
- Test port live_grid, bubbles, data, seasons: 100% xanh.
- Scan offline 1 collection đã migrate (vd `holiday-card-packs`) → 0 request tới lovepop.com (đếm `request_count`), kết quả check = parity cho các sp đó.
- 429 giả lập giữa scan → job `failed` đúng thông điệp, sp đã đọc vẫn còn trong DB, UI vẫn hiện kết quả cũ.
- Kill worker giữa job → khởi động lại → job cũ `failed` ("worker restarted"), job mới chạy được.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Bị 429 khi test thật | Cao | TB | Dev chủ yếu offline + cache; online chỉ khi cần, 1 job nhẹ |
| Web và worker giành lock | TB | TB | Worker commit theo sp; web chỉ ghi review/signoff |
| Lệch ngày lễ do TZ | TB | TB | `PDP_TIMEZONE` + test `today` cố định |
| Google ICS đổi định dạng | Thấp | Thấp | Provider fallback như Python |

## Security Considerations
Upload: chỉ nhận `.xlsx`, giới hạn kích thước (vd 50 MB), tên file sanitize, lưu ngoài `public/`. API bind localhost. CLI không in secret.

## Next Steps
Phase 08 wiring (jobs UI, sources), phase 09 (đăng ký image jobs), phase 10 (E2E scan offline).

## Follow-ups from group A review
Nguồn: reviewer-261130-2100 R1, tester-261130-2100. Owner: implementer nhóm D. Done khi: test progress chịu BUSY thoáng qua và test log khi dừng giữa job đều xanh.
- R1: `progress()` (`worker/index.ts`) chưa chịu lỗi SQLITE_BUSY thoáng qua như heartbeat. Một lần BUSY làm job fail. Scan gọi progress nhiều, nên thêm cùng cơ chế thử 3 lần trước khi coi là lỗi.
- Tester: câu log khi dừng giữa job ("ended with … no longer running") gây hiểu lầm vì job bị dừng chủ động. Đổi nội dung đúng nguyên nhân.

## Follow-ups from group B review
Owner: implementer nhóm D. Done: mục nằm trong checklist và gate xanh.
- Scan/check job từ chối chạy khi rule invalid.
- `GET /api/jobs/:id` trả Job contract snake_case.
- Parity regex động `seasons.py:28`.

## Follow-ups from group C review
Owner: implementer nhóm D (Track B). Nguồn: reviewer-261201-0230 (W1–W5, W7, S-notes), tester-261201-0200. Done khi: các test nêu dưới đây xanh trong `vitest.required.ts`.
- **Upload Odoo (W1):** route lưu file + `xlsx-archive-guard`, enqueue `odoo-validate`/load. Worker bắt `XlsxArchiveRejected` và `OdooFileUnreadable`. Done: test job với file lỗi → `failed` có thông điệp rõ, không ghi `odoo_imports` valid.
- **Worker chết giữa job (OOM từ archive nói dối):** job kết thúc `failed`, không được claim lại trong vòng lặp. Done: test claim lại sau khi worker chết → job vẫn `failed`.
- **Refresh catalog:** `keyMissing` hoặc 0 sản phẩm = thất bại, không cập nhật `meta.catalog_refreshed_at`. Done: test với fake trả thiếu key và 0 sản phẩm.
- **Storefront/PoliteClient:** một instance cho mỗi job; gặp `RateLimited` thì dừng job (cờ `limited` là theo instance). Done: test hai job liên tiếp không dùng chung cờ.
- **Odoo rows:** nạp theo thứ tự file. Done: test thứ tự nạp = thứ tự dòng.
- **Handle:** `isValidHandle` ở mọi API boundary (`POST /api/jobs`, `scan`, `products`). Done: test handle chứa `/`, `%20`, `.` bị từ chối 400.
- **Rule invalid:** job check/scan từ chối chạy (đã nêu ở group B). Done: test có.
- **Comment `xlsx-archive-guard` (S/W1 residual):** bỏ câu "lying archive" trong comment, ghi rõ giới hạn đã đo (declared-size bomb bị chặn; archive nói dối size thì không). Done: comment khớp số đo của reviewer.
- **Ported test `storefront-polite-client`:** thêm `tests/unit/fetch/storefront-polite-client.test.ts` vào `vitest.required.ts` khi `lib/scan/members.ts` có. Done: 13/13 xanh (test rate-limit season-refresh là bằng chứng job-stop).
