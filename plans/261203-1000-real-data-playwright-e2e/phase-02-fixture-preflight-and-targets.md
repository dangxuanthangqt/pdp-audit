# Phase 02 — Fixture, preflight 429, chọn collection

Priority P2 · Status done · Effort 2.5h · Phụ thuộc: phase 01

## Context links
- `tests/e2e/support/e2e-test.ts` (mẫu fixture + chặn host), `job-panel.ts`
- `lib/fetch/polite-client.ts` (chính sách 429: chờ, thử 1 lần, rồi `RateLimited`), `lib/fetch/http-errors.ts` (`RATE_LIMIT_MESSAGE`), `lib/fetch/fetch-config.ts` (`USER_AGENT`, `secretHeaderFromEnv`)
- `lib/db/schema/catalog.ts` (`collections`, `collection_products`)

## Overview
`test` riêng cho bộ thật (không có networkGuard của bộ offline), kiểm trước lovepop.com có chặn không, cầu dao khi gặp 429 giữa chừng, và chọn 1-2 collection nhỏ một cách xác định.

## Key insights
- Mọi lần 429 làm Cloudflare kéo dài chặn, và người dùng dùng chung IP: bộ test KHÔNG được thử lại. Gặp chặn một lần là ngừng mọi spec đi mạng.
- Kiểm trước chỉ 1 request (trang collection đầu tiên), cùng `USER_AGENT` + CF header như app, để kết quả giống app thấy.

## Requirements
- Preflight trong global setup (sau khi chọn collection, trước khi build): `GET https://www.lovepop.com/collections/<handle>`. 200 → ok; 429, hoặc 403/503 có `cf-mitigated: challenge` / `server: cloudflare` + trang challenge → bị chặn. Lỗi mạng (DNS, offline) → bị chặn với lý do "không có mạng".
- Bị chặn: ghi `runDir/storefront-blocked.json` `{reason, status, at}`. `E2E_REAL_STRICT=1` → setup ném lỗi; mặc định → các spec đi mạng tự skip, spec không đi mạng vẫn chạy.
- Giữa chừng: helper `failOrSkipOnRateLimit(job)` — job thất bại có `RATE_LIMIT_MESSAGE` → ghi file chặn, rồi `test.skip` (hoặc fail nếu strict) với lời "lovepop.com trả 429/Cloudflare; xem <runDir>/data/logs/rate_limits.log".
- Chọn collection: `E2E_REAL_COLLECTIONS=a,b` (kiểm handle hợp lệ bằng `isValidHandle`, có trong `collections`) hoặc tự động: `on_site=1`, `product_count BETWEEN 3 AND E2E_REAL_MAX_PRODUCTS (mặc định 12)`, có ≥1 sản phẩm khớp `odoo_products` theo SKU, có ≥1 dòng `check_results` price; `ORDER BY product_count, handle LIMIT 2`. Không có → setup ném lỗi rõ. Kết quả ghi `E2E_REAL_TARGETS` (JSON) cho worker test.
- Fixture `test`: `baseURL`, `run` (runInfo), `targets`; route trình duyệt: host ngoài allowlist (loopback, lovepop.com, cdn.shopify.com, fonts Google) → abort + fail test; server egress log mới → fail test (như bộ cũ).

## Related code files
- Tạo: `tests/e2e-real/support/storefront-preflight.ts`, `real-target-collections.ts`, `real-e2e-test.ts`, `rate-limit-breaker.ts`.
- Sửa: `tests/e2e-real/support/real-global-setup.ts` (gọi chọn collection + preflight), `real-run-paths.ts` (thêm tên biến).

## Implementation steps
1. `real-target-collections.ts`: hàm thuần nhận handle DB readonly, trả `string[]`; đọc env; lời lỗi nêu tiêu chí.
2. `storefront-preflight.ts`: `fetch` với `AbortSignal.timeout(20_000)`, `redirect: 'manual'`, header như app; phân loại trả `{ok} | {blocked, reason, status}`; không bao giờ log giá trị CF.
3. `rate-limit-breaker.ts`: `isStorefrontBlocked(run)`, `markBlocked(run, reason)`, `skipIfBlocked(test)`, `failOrSkipOnRateLimit(test, jobError)`.
4. `real-e2e-test.ts`: `base.extend` như `e2e-test.ts`, bỏ phần stub; thêm fixture `targets`; tag `@network` cho spec đi mạng → `beforeEach` gọi `skipIfBlocked`.
5. Nối vào setup; in "[e2e-real] collections: a (5), b (9); storefront ok|blocked (lý do)".

## Todo
- [x] Chọn collection (env + tự động)
- [x] Preflight + phân loại chặn
- [x] Cầu dao + skip/strict
- [x] Fixture `test` + allowlist trình duyệt + egress log
- [x] Nối vào global setup

## Success criteria
- `E2E_REAL_COLLECTIONS=khong-ton-tai` → setup dừng, lời nêu handle sai.
- Giả lập chặn (đặt `E2E_REAL_PREFLIGHT_URL` trỏ cổng loopback trả 429 — chỉ dùng thử tay, ghi trong docs) → spec `@network` skip với lý do; strict → fail ở setup.
- Chạy hai lần liên tiếp chọn cùng collection (xác định).

## Risk assessment
| Rủi ro | Khả năng / Ảnh hưởng | Đối phó |
|---|---|---|
| Collection nhỏ hết hàng / bị gỡ khỏi site | Trung bình / Thấp | Lọc `on_site=1`; quét ra 0 sản phẩm → spec báo rõ, gợi ý `E2E_REAL_COLLECTIONS` |
| Cloudflare trả 200 trang challenge | Thấp / Trung bình | Nhận diện thêm theo nội dung (`cf-chl`, "Just a moment") |
| Skip che lỗi thật | Trung bình / Trung bình | Skip chỉ khi có bằng chứng 429 (status/log); `E2E_REAL_STRICT=1` khi cần chắc |

## Security
Preflight là 1 GET chỉ đọc; CF header chỉ qua https. File chặn không chứa header.

## Next steps
Phase 03 dùng `real-e2e-test.ts` và `targets`.

## Ghi chú khi làm xong
- Tiêu chí chọn collection đã đổi so với bản đầu: CSDL thật có 132 collection trên site nhưng chỉ 4 cái từng quét (còn lại chưa có `collection_products`, `check_results`), nên KHÔNG đòi khớp Odoo/có kết quả giá trước khi quét. Cỡ = `COALESCE(product_count, grid_count, reported_count)`, từ 3 đến 12 (`E2E_REAL_MAX_PRODUCTS`), nhỏ nhất trước. Bản thật chọn `happy-birthday-suncatcher-cards (3)` và `beach-christmas-cards (4)`, hai lần chạy giống nhau.
- Spec phase 3 phải tự kiểm số sản phẩm quét ra > 0 và có ít nhất 1 sản phẩm khớp Odoo; nếu không, báo rõ và gợi ý `E2E_REAL_COLLECTIONS`.
- Máy chưa có trình duyệt Playwright: chạy `npx playwright install chromium` một lần.
- Đã thử tay: handle sai → setup dừng; `E2E_REAL_PREFLIGHT_URL` trỏ server loopback trả 429 → spec `@network` skip có lý do, `E2E_REAL_STRICT=1` → setup fail; trang gọi host ngoài allowlist → test fail. Các spec thử đã xoá.
