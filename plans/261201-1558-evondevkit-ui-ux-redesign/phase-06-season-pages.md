# Phase 06 — Season `/season`, `/season/[slug]`

## Context Links
- [page-phase-procedure.md](page-phase-procedure.md)
- App: `app/(pages)/season/{page.tsx,[slug]/page.tsx}`, `components/features/season/{season-panel,season-part-a,season-part-b-notice}.tsx` (panel cũng hiện trên dashboard)
- Test: `tests/unit/pages/{season-panel-stale-calendar,pages-render-direct,pages-render-read-model,open-route-and-loaders}.test.ts`; E2E: chưa có spec riêng → `accessibility.spec.ts` (thêm route ở phase 11)

## Overview
P2 · pending · 4h · **blockedBy phase 05** (`/season/[slug]` dùng `listing/*`). Lịch mùa vụ, dịp, phần A (từ khoá) / phần B (thông báo), danh sách sản phẩm của dịp.

## Key Insights
- `season-part-a.tsx` có chữ do phase 06 plan quy tắc đổi ("từ khóa của mùa này (trang Quy tắc)") → mục 6 quy trình chung.
- Panel đổi ở đây thì dashboard đổi theo → probe lại `/` (chỉ nhìn panel) và chạy `dashboard.spec`.
- Lịch cũ/hết hạn có cảnh báo (`season-panel-stale-calendar`) — giữ chữ + `role`.

## Requirements
Giữ nhãn, link dịp, cảnh báo lịch cũ. Probe `--stress` trên `/season/<slug>`.

## Architecture
Server page → `load-season.ts` (không đụng) → panel / phần A / listing (đã dựng ở 05).

## Related Code Files
Sửa: `app/(pages)/season/**/page.tsx`, `components/features/season/*.tsx`. Không đụng: `load-season.ts`, `components/features/listing/*` (05).
- i18n (plan i18n `261201-1739`): thêm `messages/{vi,en}/{season}.json` (§8 page-phase-procedure, commit riêng); ~~blockedBy i18n 02~~ — làm trước i18n 02 như phase 04–05 (người dùng 01/12), chữ giữ nguyên, trích chữ dời sang plan i18n.

## Implementation Steps
1. Quy trình chung bước 1 (kiểm 06 kia đã commit `season-part-a.tsx` chưa). 2. Hai lượt skill: `http://127.0.0.1:3000/season`, `/season/<slug một dịp có sản phẩm>`. 3. Cổng → dựng → probe ≤3 vòng, thêm ảnh `/` 1280 light. 4. Kiểm chứng, commit/route, báo Vi.

## Todo List
- [ ] `/season`
- [ ] `/season/[slug]`
- [ ] Test + `dashboard.spec` + axe; log Vi

## Success Criteria
Vitest các test ở Context Links + `tests/unit/ui` xanh; `dashboard.spec` + `accessibility.spec` xanh; probe 2 route 0 mã `P`; panel trên `/` không vỡ (ảnh).

## Scope Contract
Changed: markup season · Impacted: dashboard (panel), test season · Will verify: như trên · Deliberately skipped: job làm mới mùa vụ, `lib/season` (không chạm).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Giẫm chữ `season-part-a.tsx` | M | L | Mục 6 quy trình chung |
| Không có spec E2E riêng → lỗi luồng lọt | M | M | Thêm `/season`, `/season/<slug>` vào axe ở phase 11; soi luồng phase 11 |

## Rollback
`git revert` commit route.

## Security Considerations
Không đổi.

## Next Steps
Phase 11.
