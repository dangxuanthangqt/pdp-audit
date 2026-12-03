# Phase 03 — Hướng dẫn, tài liệu, E2E

Priority P2 · Status completed · Effort 1.5h · Phụ thuộc: phase 01, 02

## Mục tiêu
Người dùng biết cách huỷ (một dòng trong /guide), lý do thiết kế được ghi lại, và một spec Playwright chứng minh luồng huỷ đầu-cuối.

## File sửa / tạo
- Sửa `components/features/guide/screens/sources-guide-screen.ts` và `messages/{vi,en}/guide-screen-sources.json` — thêm một mục vào danh sách trạng thái (cạnh `stQueued`, `stFailed`): `stCancelled` ("Đã huỷ": bạn bấm Huỷ; dữ liệu đã đọc trước đó vẫn được giữ; chạy lại bất cứ lúc nào) và nêu nút Huỷ trong phần thẻ tác vụ đang chạy. Một dòng, không viết lại mục.
- Kiểm `components/features/guide/screens/dashboard-guide-screen.ts` và `collection-detail-guide-screen.ts` (có nhắc tác vụ): chỉ thêm nếu đã nói về thanh tác vụ; nếu không thì bỏ qua.
- Tạo `docs/decisions/job-cancel.md` — ngắn: trạng thái `failed`+`cancelled` (không thêm trạng thái), danh sách huỷ được và lý do, cơ chế dừng hợp tác (nhịp tim, `JobStopped`), tác vụ kế đợi handler dừng, **lý do không có trong bản gốc: là tính năng vận hành, không phải quy tắc nghiệp vụ**. Không cần dòng ở `python-deviations.md` vì không thay đổi nghiệp vụ; nếu file đó liệt kê mọi khác biệt thì thêm một dòng trỏ sang file mới.
- Tạo `tests/e2e/job-cancel.spec.ts`.
- Cập nhật `plans/261203-0019-job-visibility-and-scan-progress/plan.md`: dòng "không có API hủy" trỏ sang plan này.

## Spec E2E (một spec, mẫu `jobs-429.spec.ts`)
Cần một tác vụ ở trạng thái chờ đủ lâu để bấm. Worker thật chạy trong E2E, nên: chèn một dòng `running` giả (type `catalog`) bằng `execute` ở `tests/e2e/support/test-database.ts` để chặn `claimNextJob`, rồi xếp một tác vụ thật qua `POST /api/jobs` (hoặc `startJob`). Mở trang, thấy tác vụ "Đang chờ" trên thanh, bấm "Huỷ tác vụ #id" → thanh không còn dòng đó; `GET /api/jobs/:id` = `failed` + `error:'cancelled'`; trang `/sources` ghi "Đã huỷ". Khối `finally` xoá dòng giả (kể cả khi test hỏng) để các spec sau không bị chặn hàng đợi. Nếu chèn dòng giả không ổn, dùng phương án thay: stub làm chậm lượt quét (xem `stub-control.ts`; hiện chỉ có chế độ 429, cần kiểm cờ làm chậm).

Phần huỷ tác vụ ĐANG chạy đã được chứng minh ở test worker (phase 01) và test đơn vị nút (phase 02); không dựng E2E chạy dài (một quét thật cần mạng và lâu).

## Các bước
1. Viết mục guide vi/en; chạy `tests/e2e/guide*.spec.ts` (có thể có test đếm mục hoặc axe) để xem có phải cập nhật.
2. Viết `docs/decisions/job-cancel.md`.
3. Viết spec E2E; chạy riêng spec này rồi `jobs-429.spec.ts` và `dashboard.spec.ts` để chắc dòng giả được dọn.
4. Cập nhật dòng ngoài phạm vi ở plan 0019.

## Todo
- [x] Mục guide vi/en
- [x] `docs/decisions/job-cancel.md` (có lý do "không có trong bản gốc")
- [x] `tests/e2e/job-cancel.spec.ts`
- [x] Trỏ plan 0019 sang plan này
- [x] Cổng: typecheck, lint, i18n:scan, test guide, E2E các spec liên quan (`jobs-offline-429` nay là `jobs-429.spec.ts`)

## Xong khi
- [x] `/guide/sources` có dòng nói về nút Huỷ và trạng thái "Đã huỷ" (vi + en), không có chữ "Python".
- [x] Spec E2E mới xanh và không làm hỏng spec chạy sau nó (dòng giả đã xoá).
- [x] `docs/decisions/job-cancel.md` nêu rõ đây là tính năng vận hành, không có trong bản gốc.

## Rủi ro
| Rủi ro | Khả năng / ảnh hưởng | Đối phó |
|--------|----------------------|---------|
| Dòng giả bị bỏ sót, chặn hàng đợi các spec sau | Trung bình / Trung bình | Xoá trong `finally`, kiểm lại ở đầu spec kế (không có dòng `running` lạ) |
| Spec guide đếm mục hoặc axe phát hiện mục mới | Thấp / Thấp | Chạy `guide*.spec.ts` và cập nhật số đếm |
| Worker nhận tác vụ thật trước khi bấm (chạy quá nhanh) | Thấp / Thấp | Dòng giả `running` chặn nhận việc |

## Quay lại
Xoá spec và file docs; hoàn lại mục guide. Không ảnh hưởng mã chạy.
