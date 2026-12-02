# Phase 01 — Thanh job toàn cục, sống sót khi tải lại

Priority P1 · Status completed · Effort 3h · Phụ thuộc: không

## Mục tiêu
Một thanh trong AppShell, ở mọi trang, hiện job đang chạy và đang chờ. Tải lại hoặc đổi trang không làm mất. Trang bộ sưu tập đang quét dựng panel từ dữ liệu server.

## File sửa / tạo / xóa
- Sửa `app/api/jobs/route.ts` — `status` nhận danh sách phân tách bằng dấu phẩy (`running,queued`); giữ `status=running` cũ.
- Tạo `lib/ui/job-eta.ts` — hàm thuần: tốc độ (mục/phút) và ETA từ `started_at`, `progress_current`, `progress_total`.
- Tạo `components/shell/global-job-strip.tsx` — client, poll 2 s.
- Sửa `components/shell/app-shell.tsx` — gắn thanh, phía trên vùng `banners`.
- Xóa `components/features/dashboard/job-strip.tsx`; sửa `app/(pages)/page.tsx` bỏ `<JobStrip />`.
- Sửa `lib/db/jobs-repo.ts` — thêm `findActiveJobId(handle)` (job running/queued có `payload.handle` khớp).
- Sửa `app/(pages)/collections/[handle]/page.tsx`, `components/features/collection-detail/collection-actions.tsx`, `components/features/shared/job-launcher.tsx` — nhận `attachJobId`.
- Sửa `messages/vi/common.json`, `messages/en/common.json` — khóa `common.job.strip.*`, `common.job.type.*`.
- Tạo `tests/unit/jobs-extra/job-eta.test.ts`.

## Các bước
1. `ListQuery.status`: tách theo dấu phẩy, kiểm từng giá trị thuộc `JOB_STATUSES`, dùng `inArray`. 400 nếu giá trị lạ.
2. Viết `job-eta.ts`: `speedPerMin`, `etaSeconds`; trả `null` khi chưa đủ dữ liệu (`progress_current` = 0, không có `progress_total`, `started_at` rỗng).
3. Viết `global-job-strip.tsx`: poll `/api/jobs?status=running,queued&limit=10`; sắp running trước, queued theo id tăng; mỗi dòng: nhãn loại, handle (từ `payload.handle` nếu là chuỗi), `current/total`, thời gian đã chạy, ETA; thêm "+N đang chờ". Không có job thì không vẽ gì. Một lần đọc lỗi thì giữ dữ liệu cũ, 5 lần liền thì ẩn.
4. Khi job running biến mất khỏi danh sách: `router.refresh()` một lần.
5. Click dòng: job có handle → `/collections/{handle}`, còn lại → `/sources`.
6. Gắn vào `app-shell.tsx`; xóa JobStrip dashboard và import của nó. Thêm chuỗi vi + en.
7. Trang bộ sưu tập: gọi `findActiveJobId(handle)` ở server, truyền `attachJobId` xuống launcher quét đầu tiên; launcher gọi `follow(attachJobId)` một lần khi mount (nút quét offline vẫn bấm được, đi qua cảnh báo phase 2).
8. Test đơn vị `job-eta`; `grep -rn "JobStrip\|job-strip" tests app components` để dọn tham chiếu còn sót.

## Xong khi
- [x] Quét một bộ sưu tập, mở `/rules` và `/sources`: thanh hiện cùng số/tổng, tải lại vẫn còn. (Tester kiểm tay trên DB tạm: thanh hiện ở mọi trang, sống sót khi tải lại.)
- [x] Hai job (1 chạy, 1 chờ): thanh liệt kê cả hai, job chờ ghi "Đang chờ".
- [x] Trang bộ sưu tập tải lại vẫn hiện panel tiến độ; dashboard không còn thanh trùng (`JobStrip` đã xóa, grep không còn tham chiếu).

## Kiểm chứng (Scope Contract)
Changed: API list, AppShell, dashboard, collection page, JobLauncher. Verify: unit `job-eta` + `GET /api/jobs?status=running,queued` qua test jobs hiện có, tay trên 1 lần quét thật; E2E chỉ chạy `dashboard.spec.ts` và `jobs-offline-429.spec.ts` (một Playwright mỗi lần). Skipped: worker, scan, các trang quy tắc.

## Lệch so với kế hoạch
- Thanh đọc `limit=200`, không phải 10.
- `GET /api/jobs` trả thêm `server_now` (giờ server dạng naive); thời gian đã chạy và ETA tính theo giờ server, không lệch khi múi giờ trình duyệt khác.
- Hook poll tách sang `components/shell/use-active-jobs.ts`: 2 s khi còn job chưa xong, 10 s khi rảnh, tạm dừng khi tab ẩn, đọc ngay khi nhận `JOBS_CHANGED_EVENT` (`createJob` phát).
- `listActiveJobs` nằm ở `components/features/shared/active-jobs-api.ts`; helper loại/handle ở `lib/ui/job-display.ts`.
- Chữ "+N đang chờ" chỉ hiện khi số job chờ vượt số dòng hiển thị; một job chờ hiện thành dòng riêng "Đang chờ".
