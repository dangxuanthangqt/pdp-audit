# Phase 07 — Sản phẩm lệch nguồn `/mismatches`

## Context Links
- [page-phase-procedure.md](page-phase-procedure.md)
- App: `app/(pages)/mismatches/page.tsx`, `components/features/mismatches/mismatch-group-table.tsx`
- Test: `tests/unit/pages/{pages-render-direct,pages-render-read-model,open-route-and-loaders}.test.ts`; E2E: không có spec riêng → `accessibility.spec.ts` (phase 11)

## Overview
P2 · pending · 3h · song song được với 04/05/08/09. Bảng nhóm sản phẩm lệch giữa web và Odoo.

## Key Insights
Một bảng nhóm (dòng full-width làm tiêu đề nhóm) → chủ yếu dùng DataTable đã dựng ở 03; việc ở đây là bố cục trang, tiêu đề nhóm, trạng thái rỗng.

## Requirements
Giữ tên bảng, chữ nhóm, link sang sản phẩm. Probe `--stress`.

## Architecture
Server page → `load-mismatches.ts` (không đụng) → `MismatchGroupTable`.

## Related Code Files
Sửa: `app/(pages)/mismatches/page.tsx`, `components/features/mismatches/mismatch-group-table.tsx`. Không đụng: `load-mismatches.ts`.
- i18n (plan i18n `261201-1739`): thêm `messages/{vi,en}/{mismatches}.json` (§8 page-phase-procedure, commit riêng); **blockedBy i18n 02**.

## Implementation Steps
1. Quy trình chung bước 1. 2. `/evon:ui-ux dựng lại theo gu skill, bỏ style cũ: http://127.0.0.1:3000/mismatches` + lệnh mẫu. 3. Cổng → dựng → probe ≤3 vòng (gồm trạng thái rỗng nếu dữ liệu dev có collection không lệch). 4. Kiểm chứng, commit, báo Vi.

## Todo List
- [ ] Cổng + dựng
- [ ] Probe + test + axe tạm (chạy axe bằng probe/Playwright tay, spec ở phase 11); log Vi

## Success Criteria
Vitest test trang + `tests/unit/ui` xanh; probe 0 mã `P` light/stress; axe tay 0 serious/critical.

## Scope Contract
Changed: markup 1 route · Impacted: test render trang · Will verify: như trên · Deliberately skipped: E2E luồng (không có spec; route chỉ đọc).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Trạng thái rỗng không có trong dữ liệu dev | M | L | Ví dụ rỗng đã có trên `/design-system` (03) |

## Rollback
`git revert` commit.

## Security Considerations
Không đổi.

## Next Steps
Phase 11.
