---
phase: 3
title: "Fetch layer (polite client, 429, cache, parse) + OdooSource"
status: completed
priority: P1
effort: 10h
depends_on: [2]
parallel_group: C
test_policy: "red-first: làm xanh test port của test_parse, test_storefront, test_odoo (+ phần client của test_live_grid); thêm test HTML thật từ fixture P0"
---

# Phase 03 — Fetch layer + OdooSource

## Context Links
- Python: `audit/fetch/{http,storefront,parse,odoo}.py`, `audit/odoo_fields.py`, `audit/config.py` (USER_AGENT, MAX_REQUESTS_PER_SECOND, BASE_URL)
- Bản vẽ: "Nguồn dữ liệu", "Chính sách 429", "Parse HTML" (selectolax.lexbor)
- `docs/business-rules/PROGRESS.md` mục HTTP 429 (lịch sử Cloudflare)
- Fixture: `tests/fixtures/golden/{html-samples/**,odoo-parse.jsonl}`

## Overview
Port lớp gọi ra ngoài và lớp đọc Odoo, giữ nguyên hành vi lịch sự + chính sách 429 + định dạng cache. Chỉ worker và CLI dùng lớp này; web không bao giờ gọi lovepop.com.

## Key Insights
- Chính sách 429 chính xác (từ `http.py`): throttle `1/max_rps`, URL chứa `.json` ≥ 1,5 s; 429 → ghi log, `min_interval = max(min_interval, 2 s)`, chờ `min(60, max(Retry-After, 15))`, retry **1** lần, rồi `RateLimited`; client đặt cờ `rateLimited` → mọi request sau ném ngay. 500/502/503/504: retry tới 4 lần, backoff `2^(n+1)`, tôn trọng Retry-After ≤ 60. Lỗi transport: backoff tương tự. 404 → `NotFound`. Thông điệp `RATE_LIMIT_MESSAGE` giữ nguyên chữ.
- Cache: `sha1(path)` → `<cache>/<key[:2]>/<key>.gz`, gzip, tuổi theo mtime → **cùng định dạng Python**, app mới đọc được cache cũ (copy `data/cache/http/` lúc migrate).
- Log 429: một dòng TSV `time\tHTTP 429\turl\tserver=…\tcf-ray=…\tretry-after=…\tbody='…'` vào `data/logs/rate_limits.log`; app mới ghi thêm vào bảng (đọc từ file khi hiển thị — giữ file là nguồn).
- Node `fetch` (undici) vẫn là client không phải trình duyệt → không tự hết 429. Không giả header trình duyệt, không đổi TLS. Chỉ thêm secret header Cloudflare **khi** IT cấp (env).
- HTML parser: chọn cheerio (htmlparser2) hoặc node-html-parser bằng cách chạy **cả hai** trên mẫu thật, chọn cái khớp `parsed.json` 100%; mặc định cheerio.
- Odoo xlsx: dòng có `id` mở sp mới; dòng `id` trống = dòng nối tiếp chỉ mang thêm `virtual_bundle_ids/x_default_code` + `x_product_uom_qty`. Giữ `x_shopify_status = Active` + kênh "Online Store". Licence chỉ `x_taxonomy_license`. Thiếu/đổi tên cột → dừng, báo rõ.
- exceljs trả số JS; openpyxl trả int/float → ghi kèm kiểu (dùng `PyFloat` từ py-compat) cho field giá để fingerprint + reason khớp.

## Requirements
- `PoliteClient` inject được `fetchImpl`, `sleep`, `clock` (để port test MockTransport của Python).
- `Storefront`: collections.json (phân trang), `/collections/<h>/products.json`, `/products.json?limit=250&page=N`, `/products/<h>.js`, HTML home/collection/PDP; `collectionHandleFrom(ref)`.
- `constructor.ts`: browse `ac.cnstrc.com/browse/collection_id/<id>` với key đọc từ trang; `constructorHandle(item)`; không bị 429 của lovepop.
- `html-parse.ts`: `parseCollectionGridConfig`, `parseCollectionBubbles` (section `…__carousel_pinning…`), `parsePdpHtml` (`.flash-sale-badge` trong section `…__main`, `<personalize-button>`, `script#ProductMetafields`), `siteLinkHandles(homeHtml)`, `htmlToLines`, `parseDescription` (Cover/Inside/Front), `normalizeProduct(Js)` (`compare_at_price "0.00"` = null).
- `OdooSource` interface `{ load(): Promise<OdooSnapshot> }`; `OdooFileSource` đọc file mới nhất trong thư mục upload; `validateOdooFile(path)` nhanh (header + đếm SKU trùng + ngày export) cho API upload.

## Architecture
```
worker job ─► Storefront ─► PoliteClient ─► fetch(base+path) ─┬─ 200 → cache write → text
                                    │                          ├─ 404 → NotFound
                                    │                          ├─ 429 → log → slow → wait → retry×1 → RateLimited (cờ dính)
                                    └─ cache read (max_age)    └─ 5xx/transport → backoff ≤ 4
          └► Constructor (ac.cnstrc.com) — client riêng, không cache chung cờ 429
upload xlsx ─► validateOdooFile ─► odoo_imports(valid|rejected)
worker ─► OdooFileSource.load() ─► OdooSnapshot {products: Map<sku,OdooProduct>, warnings, sourceDate}
```

## Related Code Files
Tạo (owner 03): `lib/fetch/{polite-client,http-cache,rate-limit-log,storefront,constructor,html-parse,description-parse,product-normalize}.ts`, `lib/sources/{odoo-source,odoo-file,odoo-fields,odoo-validate}.ts`. Thêm suite của mình vào `vitest.required.ts` (chỉ dòng của mình).
Đọc: `lib/py-compat/*`, `lib/rules/*`, `config/odoo_columns.yaml`.

## Implementation Steps
1. `http-cache.ts` + test đọc file cache Python thật (giải nén so với `html-samples`).
2. `polite-client.ts` port từng nhánh `get_text`; làm xanh test port storefront/http; thêm test: chuỗi 429→429 ném `RateLimited` sau đúng 2 request, request thứ 3 ném ngay không gọi mạng; `.json` cách ≥1,5 s; Retry-After 120 → chờ 60.
3. `rate-limit-log.ts` đúng format TSV; không bao giờ làm fail request.
4. `html-parse.ts`: chạy cheerio và node-html-parser trên mọi mẫu, so `parsed.json`; chốt thư viện; ghi kết quả so sánh vào `docs/decisions/html-parser.md`.
5. `description-parse.ts` + `product-normalize.ts`; test `parse_description` golden.
6. `storefront.ts`, `constructor.ts` (DI client); test với fixture JSON.
7. `odoo-file.ts` với exceljs (streaming reader nếu file lớn); so `odoo-parse.jsonl` toàn bộ (sku, field, components, kiểu số).
8. `odoo-validate.ts`: cột theo `odoo_columns.yaml`, SKU trùng, ngày export, tỉ lệ Active+Online; trả warnings giống `odoo_warnings` Python.
9. Header Cloudflare tuỳ chọn: thêm khi env `CF_SECRET_HEADER_NAME/VALUE` có giá trị; test không thêm khi trống.

## Todo List
- [x] Cache tương thích định dạng Python — `lib/fetch/http-cache.ts`, `tests/unit/fetch-extra/http-cache.test.ts`
- [x] PoliteClient + 429 policy + log — `polite-client.ts`, `rate-limit-log.ts`, `polite-client-policy.test.ts`
- [x] Chốt HTML parser bằng mẫu thật — cheerio (parse5), parity 100%; ghi ở `docs/decisions/html-parser.md` (commit 1bb0a31).
- [x] Parse description/product/PDP/collection/home — `html-parse.ts`, `description-parse.ts`, `product-normalize.ts`; `html-golden-parity`, `parse-description-and-pdp`
- [x] Storefront + Constructor — `storefront.ts`, `constructor.ts`; `storefront-extra`, `storefront-guards`
- [x] OdooSource + validate — `odoo-source.ts`, `odoo-file.ts`, `odoo-validate.ts`; `odoo-validate`, `odoo-golden-parity`
- [ ] Test port parse/storefront/odoo xanh, vào required — parse và odoo đã vào required; `tests/unit/fetch/storefront-polite-client.test.ts` (12/13 xanh) chưa vào required, chờ `lib/scan/members.ts` (phase 05).

## Success Criteria
- 100% mẫu HTML trong fixture cho output = `parsed.json` Python (đạt; 387 PDP thật cũng khớp).
- Odoo parse: khớp Python trên 19.199 sản phẩm (mọi field + components + kiểu số) — đạt.
- Test 429: đúng số request, đúng thời gian chờ (clock giả), thông điệp giữ nguyên — đạt.

## Kết quả và sai lệch đã ship (group C, SEALED 9.5, 01/12)
Kết quả:
- HTML parser: cheerio (parse5), chọn theo kết quả chạy hai thư viện trên mẫu thật.
- Odoo: parse trùng Python trên 19.199 sản phẩm.
- 429: policy khớp `http.py`; Retry-After dạng HTTP-date giữ hành vi Python theo quyết định user.

Sai lệch (ghi lý do, không đổi hành vi nghiệp vụ):
- `odoo-fields.ts` do phase 04 sở hữu (plan ghi phase 03 tạo).
- `py-repr` chuyển sang `lib/py-compat/py-repr.ts` để bỏ vòng import fetch → checks (W9).
- Thứ tự xác định ở chỗ Python duyệt set (W6). Golden không đổi.
- Validate handle chặt hơn (`isValidHandle`) ở API boundary; mọi handle thật đều qua.
- Tags dạng chuỗi có dấu phẩy được tách thành mảng; số được ép thành text.
- Lớp lỗi riêng: `FetchError`, `UnexpectedShape` (kế thừa `FetchError`), `XlsxArchiveRejected`.
- `polite-client.ts` 205 dòng, vượt 200 (Low, chuyển phase 10).

Follow-up group B (đã xong): dùng `html-unescape` và `PyFloat`/`applyPyTypes` từ py-compat.
Follow-up group C: xem `plan.md` mục "Follow-ups from group C review" (phase 05, phase 10).

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Parser JS xử lý HTML lỗi khác lexbor | TB | Cao | So 2 parser trên mẫu thật; thêm mẫu khi scan thật gặp lệch |
| exceljs chậm/tốn RAM với 19K dòng | TB | TB | Streaming `WorkbookReader`; đo thời gian |
| undici gzip/redirect khác httpx | Thấp | TB | Test follow redirect + timeout 60 s |
| Cloudflare vẫn chặn Node | Cao | Cao (ngoài tầm port) | Offline mode (phase 05); chờ IT cấp secret header |

## Security Considerations
Secret header chỉ từ env, không ghi log/cache key; log 429 không ghi header request. File Odoo upload lưu trong `data/odoo/` (gitignored).

## Next Steps
Phase 05 (scan, catalog, check-access) dùng lớp này.
