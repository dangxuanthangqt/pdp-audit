---
phase: 6
title: "Review, Done/sign-off, reopen-diff, read models, API, Excel, migrate dữ liệu cũ, backup"
status: completed
priority: P1
effort: 12h
depends_on: [4]
parallel_group: D
test_policy: "red-first: làm xanh test port test_web (route handlers); fingerprint Done khớp 100% fixture; migrate có test đếm dòng"
---

# Phase 06 — Review, Done, read models, migrate, backup

## Context Links
- Python: `audit/signoff.py`, `audit/views.py`, `audit/export.py`, `audit/web/app.py` (routes), `audit/db.py`
- Docs: `docs/business-rules/UI_SPEC.md` (Review, Done, Excel), bản vẽ "Luồng 3", "Database", "Chuyển đổi" bước 4
- Fixture: `signoff-fingerprints.jsonl`, `excel-shape.json`; contract `lib/views/types.ts` (phase 02); reader `lib/migrate/python-db-reader.ts` (phase 04)

## Overview
Port tầng con người quyết định: review từng dòng + hàng loạt, Done theo SKU với snapshot/fingerprint, tự mở lại + diff, read models thuần cho UI/Excel, các API mutation, Excel export, script chuyển dữ liệu từ `audit.db` cũ và backup `VACUUM INTO`.

## Key Insights
- Fingerprint Done = `sha256(json.dumps(snapshot, sort_keys=True, ensure_ascii=False, default=str))` — `default=str` → giá trị lạ thành chuỗi; `flash_sale` ép bool khi không NULL; giá là REAL (`19.0`). Dùng `pyJsonDumps` + `PyFloat`.
- 0 signoff thật → không có rủi ro mất Done khi chuyển, nhưng fingerprint vẫn phải khớp fixture (đảm bảo chạy song song không lệch).
- Review khoá `product_key` = SKU (fallback handle); xoá dòng khi cả status lẫn note rỗng; `status_at_review` chỉ đổi khi đổi review status → badge "kết quả đã đổi từ lúc review".
- Thêm (được phép đổi): `rule_wrong` ("Quy tắc sai") trên review; cảnh báo "Fixed mà lần scan sau vẫn FAIL" (tính ở read model, không đổi kết quả check).
- Read model giữ ngữ nghĩa `views.py`: `ITEMS` thứ tự + nhãn + area, `SHOW_SITE_VALUE`, `worst()`, filter (`issues, area, item, status, review, q, config, show_done, listing, page`), PAGE_SIZE 100 (UI mới virtualize nên phân trang tuỳ chọn), `missing_references`, `data_status`, `_all_pass`.
- Server Components đọc read model trực tiếp (không gọi HTTP nội bộ); API route chỉ cho mutation + client fetch.
- Migrate: `check_results`/`image_checks` cũ khoá handle → map qua `products.handle→sku`. Bảng đem sang: products, collections, collection_products (handle→sku), collection_children (24), odoo_products, meta (bỏ `metrics_*`), reviews (271), signoffs (0), image_checks (742, giữ result JSON + fingerprint), holidays. Không đem `sku_revenue_monthly`. `check_results` cũ: đem sang để UI có dữ liệu ngay, rồi chạy lại check (parity đã chứng minh giống).
- Copy thêm `data/cache/http/` (cùng định dạng, phase 03) → scan offline/có cache không phải gọi lại site.

## Requirements
- `lib/signoff`: `productKey, snapshot, fingerprint, diff (text y hệt: "price $19 → $24", "2 images replaced", "Cover changed", "Odoo k: a → b"), markDone, undoDone, setSignoffNote, reopenChanged, reviewMap, setReview (sentinel "giữ nguyên")`.
- API: `GET /api/collections`, `GET /api/collections/[handle]`, `GET /api/products/[sku]`, `POST /api/reviews`, `POST /api/reviews/bulk`, `POST /api/signoffs` (done/undo/note), `POST /api/collections/[handle]/done-all-pass`, `GET /api/season/[slug]`, `GET /api/export` (xlsx stream), `GET /api/rules` (đọc YAML, read-only), `POST /api/backup`.
- Excel (exceljs): Summary + 1 sheet/area, màu theo status, freeze header, autofilter, cùng cột như `export.py`.
- `scripts/migrate-from-python.ts --from <audit.db> [--dry-run]`: idempotent, trong 1 transaction, in bảng đếm nguồn/đích; báo handle không map được SKU.
- `scripts/backup.ts`: `VACUUM INTO data/backups/audit-YYYYMMDD-HHmmss.db`.

## Architecture
```
UI action ─► app/api/* (Zod) ─► lib/signoff | lib/views mutations ─► DB
Server Component ─► lib/views/{dashboard,collection-view,product-view,season-view,mismatches,data-status,missing-references} ─► DTO (types.ts)
worker scan ─► lib/signoff/reopen.reopenChanged(products) ─► signoffs.reopened_at + reopen_diff
old audit.db ─► python-db-reader (04) ─► migrate-from-python ─► new DB (handle→sku)
```

## Related Code Files
Tạo (owner 06): `lib/signoff/{product-key,snapshot,fingerprint,diff,done,reopen,reviews}.ts`, `lib/views/{items,filters,dashboard,collection-view,product-view,season-view,mismatches,data-status,missing-references,image-row}.ts`, `lib/export/{build-workbook,sheet-style}.ts`, `lib/migrate/{migrate-tables,map-handle-to-sku,migration-report}.ts`, `scripts/{migrate-from-python,backup}.ts`, `app/api/{collections,products,reviews,signoffs,season,export,rules,backup}/**/route.ts`.
Đọc: `lib/views/types.ts`, `lib/migrate/python-db-reader.ts`, `lib/py-compat/*`.

## Implementation Steps
1. Signoff core + test fingerprint với `signoff-fingerprints.jsonl` (100%) + test diff text từ test Python.
2. Reviews (setReview sentinel, bulk) + `rule_wrong` + read-model cờ "Fixed vẫn FAIL", "kết quả đổi từ lúc review".
3. Read models theo `views.py`, trả đúng DTO Zod; test bằng DB in-memory seed từ builders.
4. API routes + test port `test_web` (gọi handler trực tiếp).
5. Excel builder; so cấu trúc với `excel-shape.json`.
6. Migrate script: dry-run trên copy `audit.db` → bảng đếm; chạy thật vào DB mới; kiểm review hiện đúng sp (lấy 20 SKU ngẫu nhiên so nguồn).
7. Backup script + API; test file backup mở được và `PRAGMA integrity_check` = ok.
8. Thêm suite vào `vitest.required.ts`.

## Todo List
- [x] Signoff core + fingerprint 100%
- [x] Reviews + bulk + rule_wrong + cờ cảnh báo
- [x] Read models (DTO Zod)
- [x] API routes + test_web xanh
- [x] Excel export
- [x] Migrate script + báo cáo đếm
- [x] Backup VACUUM INTO

## Kết quả đã ship (group D, 01/12)
Nguồn: tester-261201-0500, reviewer-261201-0530, số liệu do user báo cáo. Đối chiếu code: `lib/signoff/*`, `lib/views/*`, `lib/export/build-workbook.ts`, `lib/migrate/{run-migration,backup}.ts`, `scripts/{migrate-from-python,backup}.ts`, `lib/jobs/request-guards.ts`.
- Migrate từ `audit.db` cũ: reviews 271, image_checks 742, collection_children 24; collections 577, products 8257, collection_products 6395, odoo 19199, check_results 26877, holidays 148, signoffs 0. Sample review 20/20 đúng SKU. 0 orphan. Chạy lại: idempotent.
- Fingerprint: 53/53 Done snapshot và 742/742 image fingerprint khớp fixture Python.
- Excel: khớp cell-for-cell với fixture.
- Backup `VACUUM INTO` chạy khi worker đang ghi (94 MB): `integrity_check` ok. Giữ N bản gần nhất (`PDP_BACKUP_KEEP`, mặc định 10).
- Reviewer W7: giao dịch đọc-rồi-ghi dùng `behavior: 'immediate'` (`lib/signoff/reviews.ts`, `reopen.ts`, `signoffs`, `reviews/bulk`, `done-all-pass`).
- C1 (Origin 403, DNS rebinding): `rejectCrossSite` kiểm Host loopback, Origin khớp Host, `Sec-Fetch-Site`. Đọc code: đã sửa. Chưa chạy lại test trong phiên này.
- Handle: route `GET /api/products/[handle]`, mutation nhận handle, `product_key = sku || handle` qua `lib/signoff/product-key.ts`.

**Sai lệch so với plan (lý do → chi phí):**
- Migrate có guard: từ chối chạy đè khi đã có dữ liệu app (jobs/reviews/signoffs), cần `--force` (user quyết định). Lý do: rerun sau scan đã ghi đè 1071 `check_results` và 1 collections. Chi phí: chạy lại phải có `--force` có chủ đích.
- Contract view v2, thuần thêm trường: `shown_rows` chỉ khi có filter, `detail_deferred`, `calendar_stale`. Chi phí: client cũ đọc `rows` vẫn đúng.
- Bulk review bắt buộc có field. Chi phí: không đáng kể.
- Rule `rule_wrong` và cờ cảnh báo tính ở read model, không đổi kết quả check (đúng plan).

**Mở:** reviewer S6 — rerun migrate có thể đưa `catalog_refreshed_at` lùi (meta source-wins); S11 `markDone` bỏ qua `skipped`. Mức thấp, không chặn cutover nhưng ghi vào phase 10 checklist.

## Success Criteria
- Migrate: reviews 271→271, image_checks 742→742, collection_children 24→24, products/odoo/collections đếm khớp; 0 handle không map (hoặc liệt kê từng cái có lý do).
- Mọi review migrate hiện trên đúng SKU (mẫu 20/20).
- Test port `test_web` xanh; Excel đúng sheet/cột/màu/freeze/autofilter như fixture.
- Backup chạy khi worker đang ghi vẫn ra file `integrity_check = ok`.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Handle không có SKU / 2 handle cùng SKU | Thấp | TB | product_key fallback handle; báo cáo xung đột, không ghi đè im lặng |
| Fingerprint lệch do float/`default=str` | TB | Cao | Fixture tổng hợp phủ mọi kiểu; dùng chung `pyJsonDumps` |
| Migrate chạy 2 lần nhân đôi dữ liệu | TB | TB | Upsert theo PK, idempotent, test chạy 2 lần |
| Read model chậm với 8K sp | TB | TB | Index + query theo collection; UI virtualize |

## Security Considerations
Mutation API: chỉ localhost, validate Zod, giới hạn độ dài note; không có auth ở giai đoạn 1 (đã chốt). Backup nằm trong `data/` gitignored.

## Next Steps
Phase 05 bước 7 (reopen), 08 (wiring trang), 09 (image_checks), 10 (cutover dùng migrate + backup).

## Follow-ups from group A review
Nguồn: reviewer-261130-2100 (đoạn "Plan follow-ups", R2, R3, N4, N10, S12). Owner: implementer nhóm D. Done khi: migrate đếm khớp, test route `/api/products/[handle]` xanh, test chạy lại migrate xanh.
- Bỏ "map handle→sku" cho `check_results`, `image_checks`, `collection_products`: copy nguyên theo handle. Các dòng 29, 36, 44, 71, 79 ghi cũ, đọc theo đoạn này. Cảnh báo "trùng hoặc thiếu SKU" chỉ là thông tin; product_key rơi về handle.
- `GET /api/products/[handle]` (không còn `[sku]`). Mutation (`POST /api/reviews`, `/bulk`, `/api/signoffs`) nhận handle; server tự suy `product_key = sku || handle` qua một helper `lib/signoff/product-key.ts`.
- Suy `data_types` từ text JSON thô TRƯỚC khi `JSON.parse` (giữ `19.0` và `19`). Nếu `{}` mà có trường số → refuse hoặc log.
- R3: map tên kiểu Python lạ (ví dụ `datetime`) về `str` hoặc báo lỗi rõ. `isPyType` hiện chưa được dùng ở đâu.
- R2: `IncompatibleSchemaError` không được khuyên xoá DB khi đã có dữ liệu thật. Phân biệt "DB từ bản mới hơn" với "DB pre-release".
- R7/N10: `db:backup` giữ N bản gần nhất (keep-last-N).
- S12: mutation POST trên 127.0.0.1 không auth. Kiểm `Origin`/`Host` để chặn cross-site và DNS rebinding.

## Follow-ups from group B review
Owner: implementer nhóm D. Done: fingerprint test và DataStatus test xanh.
- `PyFloat` cho `products.price` và `compare_at_price`.
- `Date` cần `default=` trong fingerprints.
- Điền `DataStatus.rules[].error`.
- `POST /api/signoffs` nhận `{action}`.
