# Phase 09 — Nguồn dữ liệu · Jobs `/sources` + Cài đặt `/settings`

## Context Links
- [page-phase-procedure.md](page-phase-procedure.md)
- Skill: `references/rules-form.md`, `references/layouts/form.md`
- App: `app/(pages)/{sources,settings}/page.tsx`, `components/features/sources/{active-jobs,import-history,job-history,job-status-badge,odoo-upload-form,rate-limit-panel,scan-job-form}.tsx`, `components/features/settings/{backup-button,settings-view}.tsx`
- Test: `tests/unit/pages/{rate-limit-banner-and-backup,job-result-panels,pages-render-direct,pages-render-read-model,real-loaders}.test.ts`; E2E `tests/e2e/{odoo-upload,jobs-offline-429}.spec.ts`, `accessibility.spec.ts` (phase 11)

## Overview
P2 · pending · 6h · song song được với 04/05/07/08. Form quét/tải Odoo, job đang chạy, lịch sử job/nhập, log 429; cài đặt chỉ đọc + nút sao lưu.

## Key Insights
- `settings-view.tsx` có chữ do phase 06 plan quy tắc đổi (hint "Quy tắc trong CSDL, chỉ đọc", "Bảng cột Odoo trong CSDL…") → mục 6 quy trình chung.
- `rate-limit-banner.tsx` (hàm banner dùng ở layout) và `rate-limit-log.ts`, `handle.ts`, `load-*.ts` là logic → không đụng.
- Form theo `rules-form.md` (nhãn, lỗi dưới ô, nút trạng thái tải) nhưng giữ field, `name`, validate hiện có.

## Requirements
Giữ nhãn form, thông điệp lỗi, cột "Kết quả" + disclosure "Chi tiết (n dòng)" của lịch sử job, hành vi sao lưu. Probe `--stress` lịch sử job.

## Architecture
Server pages → `load-sources.ts` / `load-settings.ts` (không đụng) → form client → `api-client.ts` (không đổi) → job nền; tiến độ qua `useFollowedJob` (03).

## Related Code Files
Sửa: hai `page.tsx`, các `.tsx` trình bày ở Context Links. Không đụng: `rate-limit-banner.tsx`, `rate-limit-log.ts`, `handle.ts`, `load-sources.ts`, `load-settings.ts`.
- i18n (plan i18n `261201-1739`): thêm `messages/{vi,en}/{sources,settings}.json` (§8 page-phase-procedure, commit riêng); **blockedBy i18n 02**.

## Implementation Steps
1. Quy trình chung bước 1 (kiểm 06 kia đã commit `settings-view.tsx` chưa). 2. Hai lượt: `http://127.0.0.1:3000/sources`, `/settings`. 3. Cổng → dựng → probe ≤3 vòng (mở form tải file, trạng thái job chạy nếu E2E stub cho phép). 4. Kiểm chứng, commit/route, báo Vi.

## Todo List
- [ ] `/sources`
- [ ] `/settings`
- [ ] Test + `odoo-upload.spec` + `jobs-offline-429.spec` + axe; log Vi
- [ ] Lỗi của ô nhập trên nền mint: dùng `--error-strong` hoặc đặt trên surface; `--error-text` trên nền trang chỉ 4.48:1 (reviewer 261201-1743) W6
- [ ] `components/features/sources/job-status-badge.tsx`: job `running` đổi từ tông cam (`status-noref`) sang xám như `JobProgress` (phase 03), để một job không mang hai màu (reviewer 261201-2004 S4)

## Success Criteria
Vitest test trang + `tests/unit/ui` xanh; 2 spec E2E + `accessibility.spec` xanh; probe 2 route 0 mã `P` light/stress.

## Scope Contract
Changed: markup 2 route · Impacted: form job, lịch sử, 2 spec E2E · Will verify: như trên · Deliberately skipped: worker, API job (không chạm).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Giẫm chữ `settings-view.tsx` | M | L | Mục 6 quy trình chung |
| Đổi `<input type=file>` làm hỏng upload | L | H | Chỉ bọc dáng, giữ input thật; `odoo-upload.spec` |

## Rollback
`git revert` commit route.

## Security Considerations
Upload giữ giới hạn/kiểm phía server; không đổi guard Host; không hiện giá trị biến bí mật.

## Next Steps
Phase 11.
