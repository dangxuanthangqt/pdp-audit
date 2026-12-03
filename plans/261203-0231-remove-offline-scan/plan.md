---
title: "Bỏ tính năng quét offline"
description: "Gỡ ô tick Offline, nút Kiểm tra offline, cờ CLI --offline/--grid-id và payload offline/gridId của job scan. Giữ job members (Check ảnh cần) và các thứ khác tên 'offline' không phải tính năng."
status: completed
priority: P2
effort: 5h
branch: main
tags: [scan, ui, i18n, cleanup]
created: 2026-12-03
work_type: feature
spec_waived: "Gỡ một tính năng vận hành, không đổi quy tắc nghiệp vụ kiểm tra; người dùng yêu cầu 03/12."
relatedPlans: [261201-2156-in-app-user-guide, 261130-1751-nextjs-pdp-audit-port]
blockedBy: []
blocks: []
---

# Bỏ tính năng quét offline

App `pdp-audit-web/` (git root, `main`). "Quét offline" = lần quét không gọi lovepop.com: lấy danh sách từ lưới Constructor, dữ liệu sản phẩm từ catalog đã đọc (`membersOffline`). Dùng khi lovepop.com chặn (HTTP 429).

## Quyết định đã chốt (không mở lại)
1. Chỉ gỡ **quét offline**. Giữ job `members` + `lib/scan/members-offline.ts` + `EmptyOfflineGrid`: Check ảnh đang dùng (`worker/jobs/members.ts`). Chỉ sửa comment cho khỏi nhắc "scan offline".
2. Giữ nguyên, KHÔNG đụng: trạng thái lỗi mạng `offline` ở ô thử/kiểm tra quy tắc (`use-profile-check.ts`, `use-live-sample-preview.ts`, khối `offline` trong `guide.json`, `rules-*.json`); nhãn "không bán online" ở `sources/odoo/[sku]`; env `PDP_HOLIDAYS_OFFLINE`; E2E chạy bằng server giả (`global-setup`, `CONSTRUCTOR_URL`).
3. Bỏ cả `offline` lẫn `gridId` khỏi `ScanPayload` (gridId chỉ có nghĩa khi offline; `MembersPayload.gridId` giữ).
4. Chiều 429 mất lối thoát offline: banner và hướng dẫn chỉ còn "đợi rồi thử lại / bấm Kiểm tra truy cập lovepop.com". Không thay bằng tính năng khác.
5. Là chủ ý lệch so với bản Python (`scan --offline`): ghi vào `docs/decisions/python-deviations.md`, gỡ test parity offline tương ứng khỏi `tests/port-map.json`.

## Phases
| # | Phase | Việc | Giờ | Trạng thái |
|---|-------|------|-----|-----------|
| 1 | [Backend + CLI](phase-01-backend-and-cli.md) | Payload, handler scan, kết quả, jobs-ahead, CLI, tương thích job cũ trong hàng đợi, test | 1.5h | completed |
| 2 | [UI + chuỗi vi/en + hướng dẫn](phase-02-ui-and-i18n.md) | Ô tick, nút, icon, banner 429, `/guide` và trang con, chuỗi vi/en | 2h | completed |
| 3 | [Docs, E2E, quét sót](phase-03-docs-e2e-sweep.md) | README/docs/spec/command, E2E, `port-map`, deviations, grep cuối | 1.5h | completed |

## Phụ thuộc
- Ban đầu định đợi `261203-0211-cancel-background-jobs`; người dùng cho làm ngay (03/12) nên đã làm song song trên cùng working tree, chưa commit. Hai plan cùng sửa `job-launcher.tsx`, `guide*.json`, và phase 3 của plan kia lấy `jobs-offline-429.spec.ts` làm mẫu (plan này đổi tên file đó).
- Phase 2 và 3 cần phase 1 (kiểu `JobRequest` đổi). Phase 3 chạy sau phase 2 (grep cuối quét cả chuỗi).
- Không file nào hai phase cùng sửa.

## Rủi ro chính
- Job `scan` đang chờ trong DB lúc nâng cấp còn payload `{offline, gridId}`: `ScanPayload` là `strictObject` nên sẽ lỗi. Xử lý ở phase 1.
- Xoá nhầm hàm dùng chung với `members`. Phase 1 có bước kiểm tra grep trước khi xoá.

## Kết quả (03/12/2026)
- `tsc` sạch; eslint sạch trên phần đã sửa; vitest toàn bộ `tests/unit` xanh (1 ca timeout do tải máy, chạy riêng xanh).
- E2E (chạy riêng, không chồng phiên khác): collection-review, dashboard, guide-screens (12 trang), jobs-429, done-reopen đều xanh. Chạy chồng với phiên khác cho đỏ giả (500, ENOENT test-results).
- `reviewer`: không có lỗi nghiêm trọng; đã sửa 2 cảnh báo (job scan cũ trong hàng đợi vẫn được nhận là trùng ở `enqueue.ts` và `jobs-ahead.ts`; xoá hai câu docs còn nhắc quét offline).
- Không làm / để nguyên: `rules/rules-seed.json:3807` (ghi chú dữ liệu), `docs/parallel-run-log.md` và các tệp lịch sử; mất lối thoát khi lovepop.com chặn 429 là chủ ý (đợi rồi thử lại). Chưa commit.
