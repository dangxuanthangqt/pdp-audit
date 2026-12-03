# Phase 03 — Dashboard + quét thật

Priority P1 · Status done · Effort 3h · Phụ thuộc: phase 02

## Context links
- `tests/e2e/dashboard.spec.ts`, `collection-review.spec.ts` (mẫu so read model), `jobs-429.spec.ts`
- `tests/e2e/support/read-models.ts` (`dashboardReadModel`, `collectionReadModel`), `job-panel.ts` (`startJob`, `expectJobEnds`, `JOB_TIMEOUT_MS`), `listing-table.ts`
- `lib/jobs/job-types.ts` (`ScanPayload`), `lib/scan/scan-collection.ts`, `lib/db/schema/results.ts`
- `docs/business-rules/PROGRESS.md`, `UI_SPEC.md`

## Overview
Hai spec đầu, chạy trước mọi spec ghi: dashboard trên dữ liệu thật đúng bằng read model; quét lại collection đích trên site thật và kiểm bất biến kết quả.

## Requirements
- `01-dashboard-matches-read-model.spec.ts` (không đi mạng): ô tổng, tuổi dữ liệu, giá tham chiếu thiếu, panel mùa == `dashboardReadModel()` của bản sao. So sánh theo trường như spec offline nhưng lấy số từ read model, không hằng số.
- `02-scan-real-collections.spec.ts` (`@network`), mỗi collection đích một test:
  1. Ghi `startedAt = nowIso()` và số liệu trước quét.
  2. Mở `/collections/<handle>`, `startJob(page, 'Kiểm tra lại collection')`, chờ kết thúc với timeout tính theo kích thước: `60s + product_count × 3s` (2 req/s, ~2 request/sản phẩm + grid + trang).
  3. Job thất bại có `RATE_LIMIT_MESSAGE` → `failOrSkipOnRateLimit`. Thất bại khác → fail kèm `error` của job.
  4. Bất biến sau khi `Hoàn tất`:
     - `GET /api/jobs/:id` → `status='done'`.
     - `collections.last_scanned_at >= startedAt`.
     - Mỗi handle trong `collection_products` của collection có ≥1 dòng `check_results` với `checked_at >= startedAt`; mọi `status` thuộc tập trạng thái hợp lệ của app (lấy từ hằng số trong `lib/checks`, không gõ tay).
     - Read model `collectionReadModel(request, handle)`: `total` == số dòng `collection_products`; thứ tự sản phẩm == thứ tự `position` đã lưu (như spec offline).
     - UI: dòng "Đang hiện X / Y sản phẩm" khớp read model; tiến độ job đã hiện đủ n/n.
     - Server egress log rỗng (fixture), không request tới host ngoài allowlist.
  5. Ghi số request đã dùng (đếm dòng log fetch nếu có, hoặc `rate_limits.log` rỗng) vào attachment để theo dõi tải.
- Sau spec quét: dashboard lại hiện collection vừa quét với tuổi dữ liệu mới (một khẳng định nhẹ trong test cuối của spec 02, không lặp spec 01).

## Related code files
- Tạo: `tests/e2e-real/01-dashboard-matches-read-model.spec.ts`, `tests/e2e-real/02-scan-real-collections.spec.ts`, `tests/e2e-real/support/scan-result-invariants.ts` (truy vấn SQL bất biến, dùng lại ở phase 04/05).
- Dùng lại (import, không sửa): `tests/e2e/support/read-models.ts`, `job-panel.ts`, `listing-table.ts`, `test-database.ts`.

## Implementation steps
1. Đọc `dashboard.spec.ts` offline; viết bản thật chỉ giữ các khẳng định so read model (bỏ số cứng của snapshot vàng).
2. Viết `scan-result-invariants.ts`: `membersOf(handle)`, `resultsSince(handle, iso)`, `assertEveryMemberChecked(handle, iso)`; dùng `queryAll` của `test-database.ts`.
3. Viết spec quét; `test.describe.configure({ mode: 'serial' })`; timeout từng test theo kích thước.
4. Chạy thật hai lần; xem attachment số request, bảo đảm < 100 request/lần chạy.

## Todo
- [x] Spec dashboard == read model
- [x] Helper bất biến kết quả quét
- [x] Spec quét 1-2 collection + xử lý 429
- [x] Hai lần chạy thật xanh

## Success criteria
- Hai lần chạy liên tiếp đều xanh (hoặc skip có lý do 429), không phụ thuộc giá/tên đang có trên site.
- Cố ý làm hỏng (ví dụ xoá `check_results` của 1 sản phẩm sau quét trong lần thử tay) → spec đỏ với tên sản phẩm.

## Risk assessment
| Rủi ro | Khả năng / Ảnh hưởng | Đối phó |
|---|---|---|
| Site đổi giữa lúc quét (sản phẩm biến mất khỏi grid) | Thấp / Thấp | Bất biến dựa trên `collection_products` SAU quét, không danh sách trước |
| Quét chậm hơn dự tính | Trung bình / Thấp | Timeout theo kích thước, collection ≤ 12 sản phẩm |
| 429 giữa chừng | Thấp / Trung bình | Cầu dao phase 02; không thử lại |
| Nhãn nút đổi do i18n / plan đang làm | Thấp / Thấp | Dùng cùng nhãn với spec offline; spec offline đỏ trước sẽ báo |

## Security
Chỉ GET tới site; không gửi dữ liệu nội bộ ra ngoài. Attachment không chứa giá Odoo (chỉ số đếm).

## Next steps
Phase 04/05 dùng collection đã quét (kết quả mới) làm dữ liệu.

## Ghi chú khi làm xong
- Làm: `01-dashboard-matches-read-model.spec.ts`, `02-scan-real-collections.spec.ts`, `support/scan-result-invariants.ts`, `support/real-scan-job.ts` (chạy job, chờ theo tiến độ, 429 → cầu dao), `support/live-collection-size.ts`.
- Chạy thật 2 lần liên tiếp: 4/4 xanh (~2 phút, build bỏ qua bằng `E2E_SKIP_BUILD=1`). Phá tay (xoá `check_results` của 1 sản phẩm) → invariant báo đúng tên sản phẩm.
- Chạy cần `E2E_REAL_SOURCE_DB=<đường dẫn data/pdp-audit.db của app đang dùng>` khi chạy từ git worktree (worktree không có `data/`). Phase 6 phải ghi vào docs/dev-setup.md.
- Sai khác so với plan: (1) số sản phẩm lưu trong DB lệch nhiều so với site (3 → 64 trên lưới Constructor, 4 → 26), nên timeout theo kích thước bị bỏ; chờ theo tiến độ job (đứng yên 90 s hoặc quá 10 phút thì fail). (2) Setup hỏi site 1 request/ứng viên (`products.json`, tối đa 12) để chọn collection thật sự nhỏ, nhưng lưới Constructor vẫn có thể lớn hơn danh sách Shopify nhiều; nên có chốt: job đọc quá 80 sản phẩm thì bị huỷ và test fail, kèm hướng dẫn dùng `E2E_REAL_COLLECTIONS`. (3) Bước cuối spec 02 kiểm dashboard qua read model + trang `/collections?scanned=1` (heatmap dashboard chỉ liệt kê vài collection nhiều lỗi nhất, không đáng tin để khẳng định).
- Tải thật: collection 1 đọc 64 sản phẩm (~1.2 phút), collection 2 đọc ~3 (~30 s); số request lưu trong attachment `scan-load.json`.
