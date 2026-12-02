# Phase 03 — Tiến độ quét chi tiết, giao diện không nhảy

Priority P2 · Status completed · Effort 3h · Phụ thuộc: phase 01 (`job-eta.ts`, thanh toàn cục)

## Mục tiêu
Khi quét, thấy sản phẩm đang xử lý (handle, sku, tên nếu rẻ), nguồn cache/mạng, kết quả gần nhất, số đếm (xong, lỗi, flash sale, không có trong Odoo), tốc độ và ETA. Vùng chi tiết có chiều cao cố định, không làm khung nhảy.

## Chọn chỗ lưu (2 dòng)
Dùng lại `progress_message` chứa JSON (có `v: 1`): không migration, không đổi hợp đồng `Job`, các job khác (season, catalog, ảnh) vẫn ghi chuỗi thường. Tốc độ và ETA tính ở client từ `started_at` + `progress_current`, không lưu.

## File sửa / tạo
- Tạo `lib/jobs/scan-progress-detail.ts` — schema zod + `parseProgressDetail(message)`: trả chi tiết khi là JSON hợp lệ `v:1`, ngược lại `null`.
- Sửa `lib/scan/scan-collection.ts` — tùy chọn `onItem?(detail)`, gọi mỗi PDP sau khi xử lý xong; dòng `[i/n] handle` cũ vẫn phát khi không có `onItem`.
- Sửa `worker/jobs/scan.ts` — truyền `onItem` → `ctx.progress(done, total, JSON.stringify(detail))`.
- Tạo `components/jobs/job-detail-line.tsx` — hiển thị chi tiết hoặc chuỗi thường.
- Sửa `components/jobs/job-progress.tsx` và `components/shell/global-job-strip.tsx` — dùng `job-detail-line`.
- Sửa `messages/vi/common.json`, `messages/en/common.json` — nhãn đếm, nguồn, kết quả.
- Sửa test scan hiện có trong `tests/unit/scan/`; tạo `tests/unit/jobs-extra/scan-progress-detail.test.ts`.

## Các bước
1. Định nghĩa `ScanProgressDetail`: `v, handle, sku?, title?, source?: 'cache'|'network', outcome: 'ok'|'html_error'|'flash_sale', done, errors, flash_sale, not_in_odoo`. `sku`/`title`/`source` tùy chọn: chỉ điền khi đã có sẵn trong vòng lặp (không thêm truy vấn hay đổi `sf.pdpHtml`).
2. Trong vòng lặp `scanCollection`: các bộ đếm đã có (flash sale, tally Odoo) cộng thêm `errors`, `done`; gọi `onItem` sau mỗi PDP.
3. Worker `scan.ts`: chuyển detail thành JSON qua `ctx.progress`; các thông báo khác (`notify`) giữ chuỗi thường.
4. `parseProgressDetail` + test (JSON đúng, chuỗi thường, JSON hỏng, thiếu trường tùy chọn).
5. `job-detail-line`: vùng `min-h` cố định 2 dòng, mọi dòng `truncate` (không xuống dòng), số đếm `tabular-nums`; dòng 1 `handle · sku · tên · nguồn`, dòng 2 đếm + tốc độ + ETA. Chuỗi thường thì chỉ dòng 1, vẫn `truncate`.
6. Thay thẻ `<p>` `progress_message` trong `job-progress.tsx` và dòng chi tiết của thanh toàn cục bằng `job-detail-line`; thanh tiến trình không đổi kích thước khi text đổi.
7. Chuỗi vi + en (không có chữ "Python"/"1:1"); chạy `npm run i18n:scan`.

## Xong khi
- [x] Quét một bộ sưu tập: dòng chi tiết đổi theo từng sản phẩm, chiều cao thẻ không đổi dù handle rất dài (bị cắt bằng dấu ba chấm). Tester đo: thanh 146 px và dòng chi tiết 40 px với handle ngắn, handle 204 ký tự và chuỗi thường.
- [x] Số đếm khớp tổng kết cuối của job (cùng flash sale, lỗi, không có trong Odoo). `tests/unit/scan/scan-collection-on-item.test.ts` đối chiếu bộ đếm của `onItem` với `ScanSummary` (có một PDP html_error và một SKU không có trong Odoo); `tests/unit/jobs-extra/scan-job-progress-detail.test.ts` đối chiếu phía worker.
- [x] Job `season`/`catalog` vẫn hiện chuỗi thường, không lỗi. Tester kiểm tay job catalog đang chạy: strip hiện "Đang đọc danh sách collection", cao 146 px và dòng chi tiết 40 px như job quét (ảnh `tester-261203-job-visibility-c-strip-plain-catalog.png`). Job season chưa có ảnh riêng; cùng đường chuỗi thường, phủ bởi `tests/unit/ui/job-detail-line.test.ts`.

## Kiểm chứng (Scope Contract)
Changed: scan loop, worker scan, JobProgress, thanh toàn cục. Verify: unit (`onItem` được gọi mỗi PDP với số đếm đúng; `parseProgressDetail`) vì logic nằm ở lớp này; xem tay một lần quét thật. Skipped: E2E mới, parity Python (không đổi kết quả quét, chỉ thêm callback), các handler job khác. `lib/scan/scan-collection.ts` đụng parity: chạy lại test scan hiện có trong `tests/unit/scan/`.

## Lệch so với kế hoạch
- `title` cắt 120 ký tự; schema cho phép tối đa 300.
- Thanh toàn cục hiện tốc độ; panel `JobProgress` ở trang bộ sưu tập chỉ hiện chi tiết và số đếm, vì `JobSnapshot` chưa có `started_at`. Follow-up mở.
- `cli scan -v` in `[done/total] handle` lấy từ chi tiết đã parse.
