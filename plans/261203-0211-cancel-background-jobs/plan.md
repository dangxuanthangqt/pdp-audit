---
title: "Huỷ tác vụ nền (đang chờ hoặc đang chạy)"
description: "Thêm nút Huỷ cho tác vụ đang chờ / đang chạy (quét, check, catalog...) để khỏi phải tắt worker khi một tác vụ dài chặn hàng đợi."
status: completed
priority: P2
effort: 7h
branch: main
tags: [jobs, ui, worker, operations]
created: 2026-12-03
work_type: feature
spec_waived: "Tính năng vận hành nhỏ (huỷ job), không đổi nghiệp vụ kiểm tra; người dùng chọn bỏ spec 03/12."
relatedPlans: [261203-0019-job-visibility-and-scan-progress]
blockedBy: []
blocks: []
---

# Huỷ tác vụ nền

App `pdp-audit-web/` (git root, `main`). Worker chỉ chạy MỘT tác vụ một lúc (`worker/claim.ts`: chỉ nhận khi không còn dòng `running`). Một lần quét/catalog dài (1-2 giờ) chặn cả hàng đợi, hiện chỉ có cách tắt worker. Plan 261203-0019 đã ghi "không có API hủy" là ngoài phạm vi; plan này làm phần đó.

**Vì sao không có trong bản gốc:** đây là tính năng vận hành của app web, không phải quy tắc nghiệp vụ kiểm tra. Không đụng tới kết quả check, nên không cần song song/đối chiếu với bản gốc. Ghi lý do này vào `docs/decisions/job-cancel.md` (phase 03). Chữ trên giao diện không nhắc bản gốc.

## Quyết định đã chốt (không mở lại)
1. Không thêm trạng thái mới: dùng `status='failed'` + `error='cancelled'` (như `cancelImpactJob`). UI hiện "Đã huỷ" thay vì "Thất bại" / "Lỗi".
2. Huỷ được: tác vụ đang chờ (mọi loại). Đang chạy chỉ với `catalog`, `scan`, `check`, `season`, `image-prepare`. KHÔNG huỷ khi đang chạy: `odoo-load`, `image-import` (ghi trong transaction), `check-access`, `holidays` (ngắn), `rules-impact` (chỉ huỷ qua bản nháp). Nút ẩn; API trả 409.
3. `POST /api/jobs/:id/cancel`: 200 `{job}`, 404 không có, 409 đã xong / không huỷ được, 400 id sai. Cùng `rejectCrossSite`. Một câu UPDATE có điều kiện (race-safe).
4. UI: nút Huỷ ở thanh toàn cục và từng dòng trong hộp thoại cảnh báo hàng đợi; hỏi xác nhận khi huỷ tác vụ đang chạy; sau huỷ hiện "Đang dừng…" tới khi worker thực sự dừng.

## Phases
| # | Phase | Việc | Giờ | Trạng thái |
|---|-------|------|-----|-----------|
| 1 | [Backend huỷ](phase-01-backend-cancel.md) | `lib/jobs/cancel-job.ts` dùng chung + route + test (race, không huỷ được, worker dừng không bị ghi đè) | 2.5h | completed |
| 2 | [UI + i18n](phase-02-ui-cancel-button.md) | Nút Huỷ, xác nhận, "Đang dừng…", nhãn "Đã huỷ", chuỗi vi/en | 3h | completed |
| 3 | [Hướng dẫn, docs, E2E](phase-03-guide-docs-e2e.md) | 1 dòng trong /guide, `docs/decisions/job-cancel.md`, 1 spec Playwright | 1.5h | completed |

## Phụ thuộc
- Phase 2 cần endpoint + `lib/jobs/cancellable.ts` của phase 1. Phase 3 cần cả hai.
- Làm tuần tự, không có file nào hai phase cùng sửa.

## Kết quả kiểm tra đã làm khi lập plan
- `worker/index.ts`: `completeJob`, `failJob`, `setProgress`, `touchHeartbeat` đều có `WHERE status='running'` (`lib/db/jobs-repo.ts`, hàm `running(id)`). Tác vụ đã bị huỷ (đã `failed`) thì handler kết thúc kiểu nào cũng ghi 0 dòng, KHÔNG ghi đè `failed/cancelled`; worker chỉ log. Chi tiết ở phase 01.
- `runJob` được `await` trong `tick`, nên tác vụ kế tiếp chỉ được nhận SAU khi handler cũ dừng hẳn: không có hai tác vụ chạy chồng.

## Ngoài phạm vi
Trạng thái `cancelled` riêng (cần migration), huỷ `odoo-load`/`image-import` giữa chừng, huỷ hàng loạt, tiếp tục lại tác vụ đã huỷ, sửa `rules-impact` (vẫn huỷ qua bản nháp).

## Cổng mỗi phase
`npm run typecheck` · `npm run lint` · `npm run i18n:scan` · `npm test` (phase 03: thêm spec E2E mới).

## Cách xác nhận xong cả plan
Bắt đầu quét một collection → bấm Huỷ trên thanh toàn cục, xác nhận → thanh hiện "Đang dừng…" rồi biến mất, tác vụ chờ kế tiếp tự chạy; `/api/jobs/:id` báo `failed` + `error: "cancelled"`; trang nguồn dữ liệu ghi "Đã huỷ"; dữ liệu đã đọc trước đó vẫn còn.

## Kết quả (2026-12-03)
Hoàn thành: typecheck, lint, 5507 test, E2E `job-cancel` + `dashboard` + `jobs-429` + guide xanh. Review: 0 critical; đã sửa W1 (lời xác nhận nói rõ "dừng khi bước đang làm xong"), W2 (thời gian chờ "Đang dừng…" 75 s), W3/W4 (docs), chống bấm đúp, test nhánh 503.

**Giới hạn đã biết (chưa làm, ghi ở `docs/decisions/job-cancel.md`):** dừng chỉ có tác dụng ở lần báo tiến độ kế tiếp. Lúc chờ 429 (15 đến 60 s) và ở bước kiểm cuối của `scan`/`season`/`check` (`checkCollection` không báo tiến độ) tác vụ chưa dừng ngay; kết quả kiểm vẫn được ghi sau khi dòng đã "Đã huỷ". Cách làm tiếp: truyền `ctx.signal` vào hàm chờ của HTTP client và giữa các khu vực kiểm.
