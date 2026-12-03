# Phase 02 — Nút Huỷ trên giao diện

Priority P2 · Status completed · Effort 3h · Phụ thuộc: phase 01 (route, `lib/jobs/cancellable.ts`)

## Mục tiêu
Người dùng huỷ được tác vụ đang chờ/đang chạy từ thanh toàn cục và hộp thoại cảnh báo hàng đợi; tác vụ đã huỷ hiện "Đã huỷ", không phải "Thất bại"/"Lỗi".

## File sửa / tạo
- Tạo `components/features/shared/cancel-job-client.ts` — `cancelJob(id)`: POST, trả `{ok}` hoặc `{error}` (409 thì lấy lời server). Tách file riêng vì `api-client.ts` đã 199 dòng (giới hạn 200).
- Tạo `components/shell/cancel-job-button.tsx` — nút Huỷ + hộp xác nhận khi `running` (dùng `components/ui/dialog.tsx`, mẫu `queue-warning-dialog.tsx`). Nhận `job`, `onCancelled`. Trả `null` nếu `!canCancelJob(job)`. Không import code DB.
- Sửa `components/shell/use-active-jobs.ts` — thêm trạng thái "đang dừng" (xem Quyết định bên dưới), trả thêm `stopping` và `markStopping(job)`.
- Sửa `components/shell/global-job-strip.tsx` (84 dòng; sau khi thêm ~100): gắn nút Huỷ vào mỗi dòng; dòng đang dừng hiện "Đang dừng…" và không có nút. Nếu quá 200 dòng thì tách phần dòng thành `global-job-row.tsx`.
- Sửa `components/features/shared/queue-warning-dialog.tsx` (81 dòng) — nút Huỷ cho từng dòng tác vụ đang chạy; thêm danh sách tác vụ chờ nếu cần xem được (mặc định chỉ huỷ tác vụ đang chạy, vì dialog chỉ vẽ tác vụ đang chạy + số tác vụ chờ).
- Không sửa `lib/ui/job-display.ts`: nhận diện "đã huỷ" dùng `isCancelledJob` từ phase 01 (một nguồn, không nhân đôi logic).
- Sửa `components/jobs/job-progress.tsx` (146 dòng) và `components/features/sources/job-status-badge.tsx` — `failed` + `error='cancelled'` hiện "Đã huỷ" (tone trung tính, không đỏ), không in `error` thô; toast "Tác vụ đã huỷ" thay "Tác vụ thất bại".
- Sửa `messages/vi/common.json`, `messages/en/common.json` (`common.job.*`): `cancel.button`, `cancel.buttonLabel` ("Huỷ tác vụ #{id}"), `cancel.confirmTitle`, `cancel.confirmBody`, `cancel.confirmYes`, `cancel.keep`, `cancel.failed`, `cancel.alreadyEnded`, `status.cancelled`, `stopping`, `toastCancelled`. Sửa `messages/{vi,en}/sources.json` (`jobStatus.cancelled`).
- Tạo `tests/unit/ui/cancel-job-button.test.tsx` (hoặc theo thư mục test component hiện có).

## Quyết định nhỏ: trạng thái "Đang dừng…"
Trong DB tác vụ rời `running` ngay khi huỷ, nên lần poll kế tiếp nó biến mất khỏi danh sách, trong khi worker còn vài giây mới dừng thật. Cách đơn giản: `markStopping(job)` giữ bản sao dòng tác vụ trong state cục bộ; thanh vẽ dòng đó với chữ "Đang dừng…" (không nút, không thanh tiến độ). Gỡ khi (a) một tác vụ khác chuyển `running` trong poll (worker đã nhận việc kế → tác vụ cũ chắc chắn đã dừng), hoặc (b) quá `STOP_GRACE_MS = 15_000` (nhịp tim 10 giây + dư). Không thêm API, không thêm trường DB. Với tác vụ đang CHỜ: bỏ khỏi danh sách ngay, không cần "đang dừng".

## Các bước
1. `cancel-job-client.ts` + test nhỏ cho ánh xạ lỗi (409/404 → thông báo; mạng lỗi → thông báo, không ném).
2. `cancel-job-button.tsx`: chờ → bấm là huỷ luôn; chạy → mở hộp xác nhận ("Dữ liệu đã đọc tới giờ vẫn được giữ, như khi quét bị giới hạn tốc độ"). Nút mặc định trong hộp là "Giữ tiếp tục chạy", nút huỷ là hành động chính-nguy hiểm. Đang gọi API thì khoá nút (chống bấm đúp).
3. Sau 200: `markStopping` (nếu đang chạy) + phát `JOBS_CHANGED_EVENT` (có sẵn trong `lib/ui/jobs-ahead.ts`) để poll ngay. Sau 409: toast lời server rồi poll lại (tác vụ vừa xong/không huỷ được).
4. Gắn vào thanh toàn cục, hộp cảnh báo hàng đợi. Nhãn nút trong hộp cảnh báo là "Huỷ tác vụ" kèm `aria-label` có #id, để không lẫn với nút "Hủy" (đóng hộp) đang có trong cùng hộp.
5. Nhãn "Đã huỷ": `isCancelledJob` ở `job-progress.tsx`, `job-status-badge.tsx`.
6. Chuỗi vi + en; `npm run i18n:scan` (còn 1 phát hiện có sẵn ở `lib/ui/search-normalize.ts:7`, không do plan này).
7. Test đơn vị: nút ẩn với `odoo-load` đang chạy, hiện với `scan` chờ/chạy; xác nhận chỉ khi chạy; "Đang dừng…" gỡ đúng hai điều kiện; badge "Đã huỷ" cho `failed`+`cancelled`, "Thất bại" cho `failed` lỗi khác.

## Todo
- [x] `cancel-job-client.ts`
- [x] `cancel-job-button.tsx` + xác nhận
- [x] `use-active-jobs.ts` trạng thái dừng
- [x] Thanh toàn cục + hộp cảnh báo hàng đợi
- [x] "Đã huỷ" ở job-progress, status badge, toast
- [x] Chuỗi vi/en, i18n:scan
- [x] Test đơn vị; cổng typecheck/lint/test

## Xong khi
- [x] Tác vụ chờ: bấm Huỷ → biến khỏi thanh trong ≤ 2 giây, `/api/jobs/:id` báo `failed` + `cancelled`.
- [x] Tác vụ chạy: có hộp xác nhận; xác nhận xong thanh hiện "Đang dừng…" rồi biến mất; tác vụ kế tiếp lên chạy.
- [x] `odoo-load` đang chạy không có nút Huỷ.
- [x] Lịch sử ở trang nguồn dữ liệu ghi "Đã huỷ", không có chữ "Lỗi"/"Thất bại" cho trường hợp này.
- [x] Không có chữ "Python"/"1:1", không nhắc .bat hay "cửa sổ đen" trong chuỗi mới.

## Rủi ro
| Rủi ro | Khả năng / ảnh hưởng | Đối phó |
|--------|----------------------|---------|
| Bấm nhầm huỷ tác vụ 1-2 giờ | Trung bình / Cao | Hộp xác nhận cho tác vụ đang chạy, nút mặc định là "Giữ" |
| Hai tab cùng huỷ, hoặc tác vụ vừa xong | Thấp / Thấp | Phản hồi 409 → toast, poll lại; nút khoá khi đang gọi |
| "Đang dừng…" kẹt vĩnh viễn | Thấp / Thấp | Hết hạn `STOP_GRACE_MS` và gỡ khi có tác vụ khác chạy |
| File `global-job-strip.tsx` vượt 200 dòng | Trung bình / Thấp | Tách `global-job-row.tsx` |
| Nhầm "Hủy" (đóng hộp) với "Huỷ tác vụ" | Trung bình / Trung bình | Nhãn khác nhau + aria-label có #id |

## Quay lại
Chỉ thêm UI: revert các file trên, backend phase 01 vẫn dùng được (curl). Chuỗi mới không ảnh hưởng chuỗi cũ.

## Bảo mật
Không đưa dữ liệu mới ra UI; lời lỗi lấy từ route phase 01 (không lộ đường dẫn).
