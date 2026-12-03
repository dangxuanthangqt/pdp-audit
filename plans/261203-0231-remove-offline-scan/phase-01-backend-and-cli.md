# Phase 01 — Backend + CLI

**Ưu tiên:** P2 · **Giờ:** 1.5h · **Trạng thái:** completed · Plan: [plan.md](plan.md)

## File sở hữu
`lib/jobs/job-types.ts`, `worker/jobs/scan.ts`, `lib/ui/jobs-ahead.ts`, `scripts/cli/commands-scan.ts`, `lib/scan/members-offline.ts` (chỉ comment), `lib/scan/product-store.ts` (comment), `lib/fetch/fetch-config.ts` (comment), `lib/migrate/http-cache-copy.ts` (comment), `tests/unit/**` liên quan scan offline.

## Bước
1. `job-types.ts`: bỏ `offline`, `gridId` khỏi `ScanPayload`. `JobRequest` (strict) từ chối key lạ → client cũ gửi `offline` nhận 400, đúng ý.
2. **Job cũ trong hàng đợi:** chỉ ở phía worker (`workerPayload('scan', …)`), tiền xử lý bỏ `offline: false` và `gridId: null`; `offline: true` → job `failed` với một dòng rõ ("Quét offline đã được gỡ, hãy chạy lại bằng Kiểm tra"). KHÔNG chạy ngầm thành quét online (đang bị chặn 429 thì càng tệ). Làm gọn: một hàm nhỏ, không migration DB.
3. `worker/jobs/scan.ts`: bỏ nhánh `p.offline`, import `membersOffline`, chữ "(offline: …)"; điều kiện nạp danh sách collection chỉ còn `count === 0`; kết quả bỏ `offline`, `fetch_pdp: p.fetchPdp`. Sửa comment đầu file.
4. `lib/ui/jobs-ahead.ts`: `DEFAULTS.scan` bỏ `offline`, `gridId`. Job cũ có `offline:false` trong `stored` vẫn phải so khớp là "cùng yêu cầu": bỏ qua key legacy trong `isSameRequest` (kiểm bằng test).
5. `scripts/cli/commands-scan.ts`: bỏ `--offline`, `--grid-id`, `collectionHandleFrom` nếu thành thừa, dòng help, chữ trong `ctx.print`. Lệnh CLI của `members` (nếu có) không đụng.
6. Kiểm tra trước khi xoá: `grep -rn "membersOffline\|EmptyOfflineGrid" lib worker scripts` — vẫn phải còn `worker/jobs/members.ts`. Không xoá file `members-offline.ts`.
7. Test: xoá `tests/unit/scan-extra/offline-scan-parity.test.ts` (nếu toàn bộ là scan offline; ca nào của `members` thì giữ); sửa các test đang truyền `offline`: `rate-limited-scan-job`, `job-api-routes`, `jobs-ahead`, `done-reopen-on-scan`, `scan-job-progress-detail`, `unknown-odoo-values-job-and-parity`, `constructor-url-env`, `request-guards-host-origin`. Thêm 1 ca: payload scan cũ `{offline:true}` → job failed; `{offline:false}` → chạy như thường.

## Scope Contract
- **Changed:** payload + handler scan, CLI scan, jobs-ahead.
- **Impacted:** API `POST /api/jobs` (body scan), hàng đợi đang có, `members` (dùng chung `members-offline`), Check ảnh.
- **Will verify:** vitest các file test kể trên + `members-job.test.ts` + `image-batch-and-members.test.ts`; `npx tsc --noEmit`. Lớp unit đủ: không đổi DB, không đổi UI.
- **Deliberately skipped:** E2E (phase 3), bộ golden parity checks (không đụng logic chấm).

## Done khi
- `grep -rn "offline" lib worker scripts/cli` chỉ còn: `members-offline`/`EmptyOfflineGrid`, `holiday-providers`/`PDP_HOLIDAYS_OFFLINE`, comment về server giả.
- `tsc` sạch, các test trên xanh.
