# Phase 08 — Kiểm tra ảnh `/image-check`

## Context Links
- [page-phase-procedure.md](page-phase-procedure.md)
- Skill: `references/flows.md` (luồng nhiều bước), `references/rules-form.md`, `references/rules-state.md`
- App: `app/(pages)/image-check/page.tsx`, `components/features/image-check/*.tsx` (workflow, step-panel, prepare/import/grade step, progress-panel, batch-summary, accuracy-table, feedback, outcome/refusal)
- Test: `tests/unit/pages/{image-check-page,image-check-prepare-reset,image-check-import,image-check-feedback,job-result-panels}.test.ts`; E2E `tests/e2e/image-check.spec.ts`, `accessibility.spec.ts` (region "Tiến độ kiểm tra ảnh")

## Overview
P2 · pending · 6h · song song được với 04/05/07/09. Luồng ba bước (chuẩn bị → nhập kết quả → chấm/feedback) có job nền và tiến độ thăm dò.

## Key Insights
- Trạng thái nhiều: chưa chuẩn bị, đang chạy job, xong, bị từ chối nhập, lỗi; mỗi trạng thái phải được skill dựng một ví dụ tĩnh hoặc chụp thật — không dựng bản bấm được mới để xem.
- Hook `use-image-check-status.ts`, `use-image-job.tsx`, `image-check-api.ts` là logic → không đụng.
- Plan port: phần migration/data ảnh Vi còn chờ ký → đổi giao diện không đổi chữ của các bước Vi đang làm theo hướng dẫn.

## Requirements
Giữ nhãn bước, `role="region"` tiến độ, thông điệp từ chối nhập, bảng độ chính xác. Probe mở các bước có thể mở bằng dữ liệu dev; bước cần job chạy thật → chụp tay khi E2E chạy (stub) hoặc ghi "chưa soi được, vì …".

## Architecture
Server page → `load-image-check.ts` → `ImageCheckWorkflow` (client) → API ảnh (không đổi).

## Related Code Files
Sửa: `app/(pages)/image-check/page.tsx`, `components/features/image-check/*.tsx` trừ `use-image-job.tsx`. Không đụng: `image-check-api.ts`, `load-image-check.ts`, `use-image-check-status.ts`, `use-image-job.tsx`.
- i18n (plan i18n `261201-1739`): thêm `messages/{vi,en}/{image-check}.json` (§8 page-phase-procedure, commit riêng); `prepare-step.tsx` đổi `toLocaleString('en-US')` sang `formatInteger`; **blockedBy i18n 02**.

## Implementation Steps
1. Quy trình chung bước 1. 2. `/evon:ui-ux dựng lại theo gu skill, bỏ style cũ: http://127.0.0.1:3000/image-check?collection=holiday-card-packs` + lệnh mẫu + "luồng ba bước, giữ thứ tự bước và chữ". 3. Cổng → dựng → probe ≤3 vòng. 4. Kiểm chứng, commit, báo Vi (chỉ rõ chỗ đổi của từng bước).

## Todo List
- [ ] Cổng + dựng 3 bước + trạng thái
- [ ] Probe + test + `image-check.spec` + axe; log Vi

## Success Criteria
Vitest 5 test trang + `tests/unit/ui` xanh; `image-check.spec` + `accessibility.spec` xanh; probe 0 mã `P` light; mỗi trạng thái có ảnh hoặc dòng lý do.

## Scope Contract
Changed: markup luồng ảnh · Impacted: 5 test trang, `image-check.spec`, axe · Will verify: như trên · Deliberately skipped: job ảnh, API ảnh (không chạm).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Trạng thái job khó tái tạo để chụp | H | M | Dùng E2E stub; ghi trạng thái chưa soi |
| Vi đang làm theo ảnh chụp hướng dẫn cũ | M | M | Báo Vi kèm ảnh trước/sau từng bước |

## Rollback
`git revert` commit.

## Security Considerations
Không đổi upload/nhập file; giữ kiểm loại file phía server.

## Next Steps
Phase 11.
