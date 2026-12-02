# Phase 02 — Cảnh báo khi bắt đầu job thứ hai

Priority P2 · Status completed · Effort 2h · Phụ thuộc: phase 01 (endpoint danh sách, `job-eta.ts`)

## Mục tiêu
Bấm bắt đầu job khi đã có job chạy/chờ: hiện hộp thoại TRƯỚC khi tạo, nêu job nào đang chạy và job của bạn sẽ xếp phía sau; chọn Xếp hàng hoặc Hủy. Server vẫn tuần tự.

## Chọn cách làm (2 dòng)
Dùng lại `GET /api/jobs?status=running,queued` của phase 01, kiểm tra ở client trước `createJob`; không thêm endpoint, không đổi `enqueueUnique`. Trường `ahead` trong kết quả enqueue chỉ báo sau khi job đã tạo (không còn gì để hủy vì chưa có API hủy), nên không đạt yêu cầu "báo trước".

## File sửa / tạo
- Tạo `lib/ui/jobs-ahead.ts` — hàm thuần `jobsAhead(active, type, payload)`: bỏ job trùng type+payload (đã có đường 409), trả danh sách còn lại, running trước.
- Tạo `components/features/shared/queue-warning-dialog.tsx` — dùng `components/ui/dialog.tsx`.
- Sửa `components/features/shared/job-launcher.tsx` — gọi kiểm tra trước `createJob`.
- Sửa `components/features/shared/api-client.ts` — thêm `listActiveJobs()` (cùng schema `jobSnapshotSchema` + `type`, `payload`).
- Sửa `messages/vi/common.json`, `messages/en/common.json` — `common.job.queueWarning.*`.
- Tạo `tests/unit/jobs-extra/jobs-ahead.test.ts`.

## Các bước
1. `listActiveJobs()` gọi list endpoint, parse có kiểm tra; lỗi mạng → trả `[]` (không chặn người dùng, server vẫn an toàn).
2. `jobsAhead`: loại job cùng type + payload chuẩn hóa như `enqueueUnique` (so `JSON.stringify` payload đã mặc định; nếu khó khớp 1:1 thì chỉ so `type` và `payload.handle`/`offline` — ghi rõ trong code, trùng thật vẫn do 409 xử lý).
3. Dialog: dòng job đang chạy (`#id`, nhãn loại, handle, `current/total`, ETA từ `job-eta.ts`), số job đang chờ trước bạn, câu "Job của bạn sẽ chạy sau khi các job này xong." Hai nút: Xếp hàng / Hủy.
4. `JobLauncher.start`: lấy danh sách → nếu `jobsAhead` rỗng thì tạo luôn như cũ; nếu không, mở dialog, chỉ gọi `createJob` khi bấm Xếp hàng.
5. Giữ nguyên xử lý 409 (gắn vào job đã có) và toast hiện có.
6. Chuỗi vi + en; test đơn vị `jobsAhead` (rỗng, 1 chạy, 1 chạy + 2 chờ, job trùng bị loại).

## Xong khi
- [x] Đang quét bộ sưu tập A, bấm quét B: hộp thoại nêu quét A (số/tổng, ETA) và nói B xếp sau; Hủy thì không có job mới trong `/api/jobs`. (Tester kiểm tay.)
- [x] Chọn Xếp hàng: job B vào hàng, thanh toàn cục hiện job B là "Đang chờ". Lệch chữ: chuỗi "+1 đang chờ" không hiện với một job chờ, xem phase 01.
- [x] Bấm lại đúng job A đang chạy: vẫn gắn vào A như trước, không hộp thoại. (Tester kiểm tay.)

## Kiểm chứng (Scope Contract)
Changed: JobLauncher, api-client, thêm dialog. Verify: unit `jobsAhead` (lớp thấp nhất chứng minh được logic), kiểm tay một lần với hai job. Skipped: worker/enqueue (không đổi), E2E mới (chỉ chạy lại spec có dùng JobLauncher nếu có). Hủy job đang chờ: ngoài phạm vi (chưa có API).

## Lệch so với kế hoạch
- Thêm biến thể nội dung "chỉ xếp hàng" (queue-only) cho dialog; kế hoạch chỉ có một bản chữ.
