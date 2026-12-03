# Phase 01 — Backend huỷ tác vụ

Priority P2 · Status completed · Effort 2.5h · Phụ thuộc: không

## Mục tiêu
Một hàm huỷ dùng chung, một route `POST /api/jobs/:id/cancel`, và chứng minh bằng test rằng tác vụ đang chạy bị huỷ sẽ dừng ở lần báo tiến độ kế tiếp mà không bị ghi đè.

## Kết quả kiểm tra worker (đã đọc code)
`worker/index.ts` `runJob`, cả hai đường kết thúc đều có điều kiện trạng thái:
- Thành công: `completeJob(db, id, result)` → `UPDATE ... WHERE id=? AND status='running'` (`lib/db/jobs-repo.ts:68-72`). Đã bị huỷ thì 0 dòng, log "result discarded ... failed or stopped externally"; `failed/cancelled` giữ nguyên.
- Lỗi: `failJob(db, id, msg)` cũng `WHERE ... status='running'` (`jobs-repo.ts:77-78`). Handler ném `JobStopped` hoặc `JobLostError` thì 0 dòng, log "was failed or stopped outside this worker". Giữ nguyên `error='cancelled'`.
- Nhịp tim (10 giây) và `setProgress` cũng chỉ cập nhật dòng `running`; 0 dòng → `job$.abort()` + ném `JobStopped` (`tolerantProgress.lost`). Handler nhận `signal` đã abort nên các fetch dừng theo.
→ Không cần sửa `worker/index.ts`. Việc cần làm là khoá hành vi này bằng test (bước 6).

Lưu ý: tác vụ chỉ dừng ở lần báo tiến độ kế (mỗi sản phẩm với scan/check) hoặc tối đa ~10 giây theo nhịp tim. `tick` đợi handler dừng rồi mới nhận tác vụ kế, nên hàng đợi trễ tối đa chừng đó.

## File sửa / tạo
- Tạo `lib/jobs/cancellable.ts` — thuần (không import DB, để client dùng được): `JOB_CANCELLED = 'cancelled'`, `CANCELLABLE_RUNNING_TYPES` (catalog, scan, check, season, image-prepare), `canCancelJob({type, status})`, `isCancelledJob({status, error})`.
- Tạo `lib/jobs/cancel-job.ts` — `cancelJobRow(db, id, runningTypes)`: một UPDATE `failed` + `finished_at` + `error='cancelled'` với `WHERE id=? AND (status='queued' OR (status='running' AND type IN (...)))`. Trả `{ok:true, job}` hoặc `{ok:false, reason:'not-found'|'finished'|'not-cancellable'}` (khi 0 dòng thì đọc lại dòng để phân loại).
- Sửa `lib/rules/edit/impact-job-queue.ts` — `cancelImpactJob` gọi `cancelJobRow(db, jobId, ['rules-impact'])`; `IMPACT_CANCELLED` = `JOB_CANCELLED` (re-export, một nguồn).
- Tạo `app/api/jobs/[id]/cancel/route.ts` — POST; `rejectCrossSite`, kiểm tra id như route GET (`/^[1-9]\d{0,15}$/`), gọi `cancelJobRow(..., CANCELLABLE_RUNNING_TYPES)`, trả `toJobContract(job)`; bắt lỗi DB → 503 như route GET.
- Tạo `tests/unit/jobs-extra/cancel-job.test.ts`, `tests/unit/jobs-extra/job-cancel-route.test.ts`, `tests/unit/worker/cancel-running-job.test.ts`.

## Các bước
1. Viết `cancellable.ts`; kiểu `type` là `string` (còn `odoo-validate` v.v. ngoài `Phase05JobType`).
2. Viết `cancel-job.ts`. Đặt `finished_at` bằng `nowIso()`. Giữ `progress_*` để UI còn thấy đã đọc tới đâu. Không đọc-rồi-ghi: điều kiện nằm trong chính câu UPDATE.
3. Đổi `cancelImpactJob` sang hàm chung; chạy lại `tests/unit/worker/rules-impact-job.test.ts` và test bản nháp để chắc hành vi cũ không đổi.
4. Viết route theo mẫu `app/api/jobs/[id]/route.ts`. Phân loại: `not-found`→404, `finished`→409 ("Tác vụ đã kết thúc"), `not-cancellable`→409 ("Loại tác vụ này không huỷ được khi đang chạy"); lời lỗi tiếng Anh như các route khác.
5. Đọc `worker/jobs/{catalog,scan,check,season,image-prepare}.ts` tìm ghi DB nằm SAU lần báo tiến độ cuối (bước chốt). Nếu có ghi dở dang gây dữ liệu nửa vời thì ghi vào phase này và bỏ loại đó khỏi `CANCELLABLE_RUNNING_TYPES`. Dự kiến: ghi từng sản phẩm hoặc theo lô, dữ liệu đọc xong vẫn giữ (khớp quyết định 4).
6. Test (xem bảng dưới).

## Ma trận test
| Lớp | Chứng minh |
|-----|-----------|
| unit `cancel-job` | queued→cancelled; running catalog→cancelled; running `odoo-load`/`image-import`/`check-access`/`holidays`/`rules-impact` → `not-cancellable`, dòng không đổi; done/failed → `finished`; id lạ → `not-found`; **race**: dòng chuyển `done` trước câu UPDATE → `finished`, không ghi đè `result`; `cancelImpactJob` vẫn huỷ rules-impact đang chạy |
| unit route | 200 + khớp schema `Job`; 404; 409 (hai trường hợp); 400 cho `0`, `-1`, `abc`, `1.5`, số quá lớn; 403 khi Origin lạ (mẫu `jobs-get-routes-guard-matrix.test.ts`); gọi hai lần: lần hai 409 |
| worker | handler giả báo tiến độ từng bước: huỷ giữa chừng (gọi `cancelJobRow`) → lần báo kế ném `JobStopped`, dòng vẫn `failed/cancelled`, `finished_at` không đổi, `result` null, tác vụ chờ kế tiếp được nhận sau đó; handler tự trả kết quả sau khi bị huỷ → `completeJob` 0 dòng, trạng thái giữ `cancelled` |

## Todo
- [x] `lib/jobs/cancellable.ts`
- [x] `lib/jobs/cancel-job.ts` + `cancelImpactJob` dùng chung
- [x] Route `POST /api/jobs/[id]/cancel`
- [x] Đọc 5 handler tìm ghi sau lần báo cuối, ghi kết luận
- [x] 3 file test
- [x] Cổng: typecheck, lint, test

## Xong khi
- [x] Cả bảng test xanh; `rules-impact-job.test.ts` và test bản nháp quy tắc vẫn xanh.
- [x] `git diff` không có `worker/index.ts`.

## Rủi ro
| Rủi ro | Khả năng / ảnh hưởng | Đối phó |
|--------|----------------------|---------|
| Handler ghi dở sau lần báo cuối rồi mới dừng | Thấp / Trung bình | Bước 5; loại khỏi danh sách huỷ được nếu có |
| Huỷ ngay lúc tác vụ vừa xong | Trung bình / Thấp | UPDATE có điều kiện; 0 dòng → 409; có test race |
| Tác vụ không báo tiến độ lâu (bước dài) nên dừng chậm | Thấp / Thấp | Nhịp tim 10 giây cũng abort `signal`; UI nói rõ "Đang dừng…" |
| `cancelImpactJob` đổi hành vi | Thấp / Trung bình | Chạy lại test cũ; cùng câu UPDATE, chỉ chuyển chỗ |

## Quay lại
Revert thuần cộng thêm: xoá route + 2 file lib + test, trả `cancelImpactJob` về bản cũ (một câu UPDATE). Không đổi schema, không có dữ liệu cần dọn; dòng đã `failed/cancelled` vẫn là dòng `failed` hợp lệ.

## Bảo mật
Cùng guard loopback/Origin như mọi route; id kiểm tra chặt; không nhận body. Chỉ đổi trạng thái, không đọc tệp hay đường dẫn.

## Kết luận bước 5 (đã đọc 5 handler)
`scan` ghi từng PDP trong giao dịch riêng, `catalog` ghi một khối sau khi đọc xong; dừng giữa chừng không để dữ liệu nửa vời. Cả 5 loại giữ nguyên trong danh sách huỷ được.
