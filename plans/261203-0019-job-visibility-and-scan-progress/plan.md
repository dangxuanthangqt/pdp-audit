---
title: "Thanh job toàn cục, cảnh báo job thứ hai, tiến độ quét chi tiết"
description: "Job đang chạy luôn thấy ở mọi trang và sau khi tải lại; cảnh báo trước khi xếp job sau job đang chạy; dòng chi tiết sản phẩm đang quét không làm giao diện nhảy."
status: completed
priority: P2
effort: 8h
branch: main
tags: [jobs, ui, scan, progress]
created: 2026-12-03
work_type: feature
spec_waived: "Bỏ qua spec, plan gọn (Recommended)"
---

# Thanh job toàn cục + cảnh báo job thứ hai + tiến độ quét chi tiết

App `pdp-audit-web/` (git root, `main`). Quét bộ sưu tập lớn (vd 7.703 sản phẩm) mất 1-2 giờ vì client lovepop.com bị giới hạn 2 req/s và chạy tuần tự. Worker chỉ chạy MỘT job một lúc (Cloudflare trả 429 khi nhiều client) — **giữ nguyên**.

## Phases (làm theo thứ tự, mỗi phase ship riêng được)

| # | Phase | Việc | Giờ | Trạng thái |
|---|-------|------|-----|-----------|
| 1 | [Thanh job toàn cục](phase-01-global-job-strip.md) | 1 thanh trong AppShell cho running + queued; thay JobStrip của dashboard; trang bộ sưu tập dựng panel từ server nên tải lại không mất | 3h | completed |
| 2 | [Cảnh báo job thứ hai](phase-02-second-job-warning.md) | Hỏi xác nhận trước khi tạo job khi đã có job chạy/chờ; server vẫn tuần tự | 2h | completed |
| 3 | [Tiến độ quét chi tiết](phase-03-structured-scan-progress.md) | Chi tiết sản phẩm đang quét (JSON trong `progress_message`), tốc độ, ETA, vùng chi tiết cao cố định | 3h | completed |

## Kết quả / Còn mở
- Code xong 3 phase. Gate: typecheck, lint, `npm test` 365 file / 5356 pass / 0 fail, `test:parity` 1650 pass, E2E dashboard + jobs-offline-429 3/3.
- `npm run i18n:scan` exit 1 vì 1 phát hiện có sẵn ở `lib/ui/search-normalize.ts:7`, không thuộc thay đổi này. Không phải blocker của change này.
- Kiểm tay trên DB tạm, không gọi lovepop.com. Còn mở, kiểm tay sau này: quét live một bộ sưu tập lớn (7.703 sản phẩm). Hiện bị cấm vì sự cố Cloudflare 429. Chủ: user, khi được phép.
- Lệch kế hoạch (chi tiết trong từng phase): poll limit 200, `server_now`, hook tách file, dialog biến thể queue-only, title 120/300.
- Còn mở, chờ quyết định: `/sources` hiện cả thanh toàn cục lẫn ActiveJobs cho cùng job. Chủ: user (quyết định sản phẩm).
- Còn mở, thiết kế: `membersOffline` không có chi tiết từng sản phẩm; hủy job: xem plan `261203-0211-cancel-background-jobs`.
- Còn mở, tùy chọn từ reviewer chưa làm: cờ dirty khi wake-up giữa lượt đọc, giới hạn sku, mặc định payload phía client, router trong ref, giả định PDP_TIMEZONE cùng host. Chủ: dev, làm khi đụng lại file.
- Follow-up: `JobSnapshot` thêm `started_at` để panel trang bộ sưu tập có tốc độ/ETA. Chủ: dev.
- Tester chưa có báo cáo bằng văn bản trong `plans/reports/` (chỉ có ảnh `tester-261203-job-visibility-*.png`). Chủ: tester, ghi báo cáo để lưu vết.

## Phụ thuộc
- Phase 2 dùng `GET /api/jobs?status=running,queued` và `lib/ui/job-eta.ts` của phase 1.
- Phase 3 dùng `lib/ui/job-eta.ts` (phase 1) và sửa `global-job-strip.tsx` (phase 1).
- Không có file nào hai phase cùng sửa song song (làm tuần tự).

## Ngoài phạm vi
Chạy job song song, đổi giới hạn 2 req/s, tùy chọn bỏ qua PDP, trang mới. Hủy job (đang chờ hoặc đang chạy) không làm ở plan này: xem plan `261203-0211-cancel-background-jobs`.

## Ghi chú giao nhau
Sửa `components/shell/app-shell.tsx` (thêm 1 chỗ gắn) và thêm khóa vào `messages/{vi,en}/common.json` (`common.job.*`). Cả hai chỉ cộng thêm, không cần thứ tự với plan 261201-1558 (redesign) hay 261201-1739 (i18n); nếu redesign đang viết lại AppShell thì gắn thanh vào chỗ tương đương. Văn bản UI không có chữ "Python"/"1:1", không nhắc .bat hay "cửa sổ đen".

## Cổng mỗi phase
`npm run typecheck` · `npm run lint` · `npm run i18n:scan` · `npm test`.

## Cách xác nhận xong cả plan
Bắt đầu quét bộ sưu tập lớn → chuyển trang, tải lại: thanh vẫn hiện số/tổng, thời gian đã chạy, ETA → bấm quét bộ sưu tập khác: hộp thoại nêu job đang chạy, cho Hủy/Xếp hàng → panel quét không đổi chiều cao khi handle dài ngắn khác nhau.
