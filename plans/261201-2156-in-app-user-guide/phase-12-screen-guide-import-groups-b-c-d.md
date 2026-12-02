# Phase 12 — Nhập trang con nhóm B, C, D (mỗi nhóm một commit)

## Context Links
- Khung đã dựng: [phase-11](phase-11-screen-guide-route-renderer-tests-and-group-a.md) · nháp: `guide-screens-draft-{b-dashboard-season-mismatches,c-sources-settings-image-check,d-rules-and-reports}.md` (phase 08–10, đã duyệt)
- `docs/i18n.md`, `components/features/guide/guide-screen-pages.ts`, `tests/e2e/accessibility.spec.ts`

## Overview
P2 · pending · 4h (≈ 1.3h/nhóm) · chờ 11 + nhóm tương ứng duyệt. Việc gần như cơ học: điền spec + JSON, không sửa bộ dựng. Nhóm nào duyệt trước nhập trước; **tuần tự** trong một phiên (cùng sửa `guide-screen-pages.ts`, `index.ts`, `accessibility.spec.ts`).

## Key Insights
- Test coverage của phase 11 tự đòi khoá `columns.*` của namespace mới nhập → thiếu dòng nào lộ ngay.
- `rules` là trang con duy nhất có 4 phần (h2 theo thẻ, mục 2–6 là h3): nếu bộ dựng phase 11 chưa có "phần", thêm ở commit nhóm D (một prop `parts?`) — sửa đúng file khung, chạy lại E2E cả trang con nhóm A.
- `season-detail` link tới `/guide/collection-detail#columns` (đã có từ nhóm A).
- Nhóm D: ghi chú vào plan `261202-0025-rule-import-and-editing` (plan.md, 1 dòng): khi thêm sửa quy tắc thì sửa `guide-screen-rules.json` (§9 bước 6).
- Cổng skill: không chạy lại đầy đủ (cùng bộ dựng đã qua cổng ở 11); chỉ probe `--sweep` 375/1280 mỗi trang con mới; vấn đề dáng chung → sửa khung một commit riêng `fix(guide)`.

## Requirements
Như phase 11 cho từng trang con mới: h1, mục theo phase 06, en đủ, axe sạch, link < 400, không chữ cấm.

## Related Code Files
- Tạo theo nhóm: `components/features/guide/screens/<slug>-guide-screen.ts`, `messages/{vi,en}/guide-screen-<slug>.json` — B: `dashboard`, `season`, `season-detail`, `mismatches`; C: `sources`, `settings`, `image-check`; D: `rules`, `reports`.
- Sửa: `guide-screen-pages.ts` (điền spec), `messages/{vi,en}/index.ts` (+1 dòng/slug), `tests/e2e/accessibility.spec.ts` (+1 mục/slug), `DESIGN.md` (dòng "Màn đã dựng" nếu skill ghi); D thêm: bộ dựng (nếu cần `parts`), `../261202-0025-rule-import-and-editing/plan.md` (1 dòng ghi chú).

## Implementation Steps
1. Mỗi nhóm: cổng "Duyệt" + soát khoá UI với `main` → spec + JSON vi/en → `npm run typecheck && npx vitest run --config vitest.required.ts tests/unit/ui tests/unit/i18n` → E2E `guide-screens.spec.ts` + axe → probe `--sweep` → commit `feat(guide): per-screen guide for <màn…>` (tác giả theo git config cục bộ, không nhắc AI).
2. Sau nhóm cuối: `/guide` bản đồ màn link đủ 12 trang con (E2E kiểm số link trang con = 12; 4 mục Quy tắc trỏ neo của `/guide/rules`).

## Todo List
- [ ] Nhóm B (4 trang con) — commit
- [ ] Nhóm C (3 trang con) — commit
- [ ] Nhóm D (`rules` 4 phần, `reports`) — commit; ghi chú plan quy tắc
- [ ] Bản đồ màn đủ 12 link; E2E đủ

## Success Criteria
Mỗi commit: `npm run typecheck && npm run lint && npm test` mã 0, E2E `guide.spec.ts` + `guide-screens.spec.ts` + `accessibility.spec.ts` mã 0. Cuối: sổ đăng ký không còn `spec: null`; coverage xanh không có slug miễn.

## Scope Contract
- **Changed**: spec + messages của trang con mới, 1 dòng/slug ở `index.ts` và axe.
- **Impacted**: test khớp khoá, typecheck, E2E guide (lặp theo link).
- **Will verify**: unit ui + i18n mỗi nhóm, `npm test` đủ trước commit cuối, E2E guide + axe.
- **Deliberately skipped**: E2E nghiệp vụ — không chạm trang thật (`git diff --name-only` như phase 11).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Nhóm duyệt lệch thời gian → phase kéo dài | M | L | Nhập từng nhóm độc lập; plan ghi tiến độ theo nhóm |
| Thêm `parts` cho Quy tắc làm vỡ trang con nhóm A | L | M | Prop tuỳ chọn; E2E lặp mọi trang con |

## Rollback
`git revert` commit của nhóm → trang con đó về `spec: null` (404, bản đồ màn không link); nhóm khác không ảnh hưởng.

## Security Considerations
Như phase 11.

## Next Steps
Phase 13 (nếu chọn); phase 05 (README) không cần đổi — vẫn trỏ "Hướng dẫn".

## Kết quả 02/12
Làm chung với phase 11 (xem "Kết quả 02/12" ở phase-11): nhóm B, C, D đã nhập, sổ đăng ký không còn `spec: null`, `/guide` link đủ 12 trang con (E2E kiểm), coverage xanh với 4 khoá cột bỏ có lý do. Ghi chú 1 dòng đã thêm vào `../261202-0025-rule-import-and-editing/plan.md`. Chưa commit (chờ lệnh; dự kiến commit theo nhóm như mục Implementation Steps).
- [x] Sửa sau review + test (02/12): xem danh sách A1–A5, B ở "Kết quả 02/12" của phase-11 (nhóm B, C, D có dòng đổi).
