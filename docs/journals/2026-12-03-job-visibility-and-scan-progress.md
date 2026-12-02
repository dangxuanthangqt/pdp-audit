# Thanh job toàn cục, cảnh báo job thứ hai, tiến độ quét chi tiết

**Date**: 2026-12-03 01:57
**Severity**: medium
**Component**: jobs (AppShell, job-launcher, scan worker, `GET /api/jobs`)
**Status**: resolved (code và test xong; chưa quét live)

## What Happened

User hỏi vì sao quét bộ sưu tập 7.703 sản phẩm chậm và UI hiện gì. Câu trả lời: scan mở từng trang PDP tuần tự ở 2 req/s, giới hạn này cố ý sau các sự cố Cloudflare 429 ngày 2026-11-20 và 11-26. Từ đó user muốn ba thứ: chi tiết từng sản phẩm không làm giao diện nhảy, thanh job hiện trên mọi trang và sống sót qua reload, và cảnh báo khi bấm job thứ hai. Plan 3 phase (spec bỏ qua, mức low) được chạy bằng `takumi --auto`. Commit `485cdc8` là code, `2c61c2a` và `0dc0e49` là docs và plan. Đều trên `main`, chưa push.

## The Brutal Truth

Ba phase cùng sửa `job-launcher`, `global-job-strip` và `messages/*/common.json`, nên được chạy tuần tự, mỗi phase một agent, và việc này đúng. Phần khó chịu là phiên bị ngắt giữa phase 02: nửa số file đã nằm trên đĩa, nửa còn lại thì chưa. Kiểm tra working tree trước rồi gửi `SendMessage` cho đúng agent đang dang dở để nó làm tiếp, không làm lại từ đầu. Agent báo `job-launcher.tsx` bị sửa chồng trong lúc nó làm (có thể do phiên cũ chưa dừng hẳn) và phải dọn trạng thái trùng lặp; file cuối đã được đọc lại và sạch.

Trong review còn lộ hai chỗ đọc `progress_message` mà không ai nhớ tới: màn Sources (job history) và `cli scan -v` sẽ in thẳng chuỗi JSON thô. ETA thì sai vài giờ giữa các múi giờ, vì trộn giờ trình duyệt với giờ server dạng naive.

## Technical Details

- Scan ghi JSON v1 vào `jobs.progress_message`, validate ở `lib/jobs/scan-progress-detail.ts`. Dòng chi tiết cố định `min-h-10` ở `components/jobs/job-detail-line.tsx`.
- ETA dùng `serverFrameNowMs` trong `lib/ui/job-eta.ts`, lấy `server_now` từ `GET /api/jobs`.
- Test flaky: `tests/unit/rules-edit-ui/shared-odoo-and-naming-flow.test.ts > a deleted column can be added again` báo `TestTimeoutError: 20000ms` khi chạy full suite lúc các agent khác đang chạy. Chạy lại riêng thì 7/7 pass. Bản đầu được giữ ở `evidence/temper-results-raw.attempt1.json`.
- Kết quả cuối: typecheck, lint sạch; `npm test` 365 file, 5356 pass, 0 fail (chạy riêng, 113 s); parity 1650 pass; E2E 3/3.

## What We Tried

- Chạy full suite khi các agent khác đang chạy: một timeout 20 s, exit 1. Không tin kết quả đó và cũng không bỏ qua.
- Chạy riêng file flaky: pass. Rồi chạy lại full suite một mình: pass. Bản fail vẫn để lại làm vết kiểm toán.
- Kiểm tay chỉ trên bản copy DB tạm và stub cục bộ. Không gọi lovepop.com. Vì vậy một scan live thật chưa được kiểm chứng; các số đếm khớp với summary dựa trên unit test.

## Root Cause Analysis

Việc phiên bị ngắt không có lỗi gốc để sửa; điều cần là cách xử lý (xem Lessons). ETA sai là do một giả định ngầm (client và server cùng múi giờ) không ai viết ra. Hai chỗ in JSON thô là do không ai liệt kê mọi nơi đọc `progress_message` khi đổi định dạng cột. Flaky test là do test có timeout 20 s chạy dưới tải, cộng với việc chưa có ai sở hữu nó.

## Lessons Learned

- Phase nào chung file thì chạy tuần tự, không song song (lần này làm đúng). Nên ghi rõ thứ tự này vào plan.
- Khi một cột text trong DB thành dữ liệu có cấu trúc, grep MỌI nơi đọc cột đó trước khi merge, không chỉ chỗ đang sửa.
- Tính elapsed và ETA trong khung giờ của server (`server_now`), không dùng giờ trình duyệt.
- Session bị ngắt: kiểm working tree, rồi resume đúng agent bằng `SendMessage`. Đừng làm lại.

## Next Steps

- Dev: sửa test flaky (cho timeout hợp lý hoặc tách khỏi full suite dưới tải). Làm khi đụng lại file.
- User: quyết `/sources` hiện cùng một job hai lần (thanh toàn cục và danh sách ActiveJobs có sẵn).
- Dev: sửa `messages/{vi,en}/guide-screen-dashboard.json` (khóa `jobStrip`, `hiddenBlocks`) vì còn mô tả thanh chỉ có trên dashboard.
- Dev: thêm `started_at` vào `JobSnapshot` để panel trang bộ sưu tập có tốc độ và ETA. Đồng thời kiểm tay một scan live khi user cho phép.
- Dev: `lib/ui/search-normalize.ts:7` làm `npm run i18n:scan` exit 1. Lỗi có sẵn, không thuộc change này.
- Dev: commit `2c61c2a` có subject "design tokens", hơi thổi phồng thay đổi thực tế.
