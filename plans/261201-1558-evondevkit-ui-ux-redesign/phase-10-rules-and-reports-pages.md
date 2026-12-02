# Phase 10 — Dựng 4 trang `/rules` + phần hiển thị giá trị Odoo mới + `/reports`

## Context Links
- [page-phase-procedure.md](page-phase-procedure.md)
- Plan quy tắc: [`../261201-1055-unified-rule-standard/phase-07-rules-browser-page.md`](../261201-1055-unified-rule-standard/phase-07-rules-browser-page.md) — **dữ liệu**: view model `components/features/rules-reports/{rule-standard-view-model,shared-units-view-model}.ts`, loader `load-rule-standard.ts`, `load-unknown-odoo-values.ts`, read model `lib/views/{rule-history,unknown-odoo-values}-read-model.ts`, kết quả job `unknownValues`/`unknownValuesTotal`
- App hiện có: `app/(pages)/{rules,reports}/**`, `components/features/rules-reports/{rules-viewer,report-form,rule-wrong-list}.tsx`, `load-rules.ts` (9 bản sao Python), `lib/ui/job-result.ts`

## Overview
P2 · pending · **16h** (4 route mới dựng từ đầu 11h — trước đây plan quy tắc dựng, nay chuyển sang đây; phần hiển thị giá trị Odoo mới 2h; `/reports` + cổng skill + E2E/axe 3h) · **blockedBy phase 03 + phase 04 ở đây + plan quy tắc phase 07 (dữ liệu)** · chủ dự án 2026-12-01: tách phase 07 — plan quy tắc làm dữ liệu/view model, plan này dựng 4 trang `/rules` + phần hiển thị giá trị Odoo mới.

## Key Insights
- **Không sửa** view model, loader, read model (`components/features/rules-reports/*.ts`, `lib/views/*`); thiếu trường → hỏi chủ plan quy tắc. Chỉ `.tsx`, `app/(pages)/**/page.tsx`, `lib/ui/job-result.ts` (trình bày).
- View model trả **khoá** nhãn/trạng thái → nhãn tiếng Việt nằm ở `messages/{vi,en}/rules.json` (i18n §8).
- 4 route `export const dynamic = 'force-dynamic'` (build không mở DB), server components, không client JS ngoài `FilterBar` trong `<Suspense>`.

## Requirements
- **Tab** 4 route `/rules`, `/rules/catalog`, `/rules/shared`, `/rules/history`, `aria-current="page"`.
- `/rules`: bảng 72 hồ sơ + dòng mở rộng `<details>`; neo `id=<slug>`; lọc nhóm/audit/tìm; nhãn giá trống "Không bán bản này"/"Chưa xác nhận" (badge trung tính + icon); quyết định cạnh giá trị; cảnh báo đúng ô; liên kết `/rules/catalog#<ID>`, `/rules/history?unit=…`.
- `/rules/catalog`: neo `id=<ID>`; tham số liên kết tới `/rules/shared#shared-<unit>`.
- `/rules/shared` ("Cấu hình chung"): 8 mục, neo `id=shared-<unit>`, bảng dễ đọc (không YAML), danh sách đúng thứ tự, 5 thay đổi gần nhất.
- `/rules/history`: bảng bộ thay đổi + lá khi mở; khối lỗi/cảnh báo hiện hành; khối **"Giá trị Odoo mới"**; khối **"Nguồn Python (chỉ xem)"** 9 bản sao kèm comment (tới cutover; thay `rules-viewer.tsx` cũ).
- Văn bản quy tắc tiếng Anh `lang="en"`. Banner theo `state`: `invalid` như hiện nay; `stale`/`empty` → câu tiếng Việt đã chốt (phase 04 plan quy tắc) + dòng kỹ thuật chép được; `stale` vẫn hiện đầy đủ quy tắc tốt gần nhất. Header trang không còn nhắc file YAML.
- **Giá trị Odoo mới**: (1) khối ở `/rules/history`; (2) **banner dashboard do phase này sở hữu**, đặt sau khi phase 04 xong: thêm `components/features/dashboard/unknown-odoo-values-banner.tsx` + một dòng trong `app/(pages)/page.tsx`, gọi `load-unknown-odoo-values.ts` (không sửa `load-dashboard.ts`) — ngoại lệ sở hữu thư mục của 04; (3) câu trong kết quả job nạp Odoo: `lib/ui/job-result.ts` thêm dòng "Odoo có giá trị <trường> mới: '<giá trị>' (<n> sản phẩm)" (≤ 50 + "… và N giá trị khác").
- `/reports`: form báo quy tắc sai + danh sách `rule_wrong` → giữ field/handler.

## Related Code Files
- Tạo: `app/(pages)/rules/{catalog,shared,history}/page.tsx`; `components/features/rules-reports/{rules-section-tabs,product-type-table,product-type-row-detail,rule-catalog-table,shared-unit-section,shared-seasons-section,shared-list-table,rule-history-table,rule-issues-panel,unknown-odoo-values-block,python-source-block,null-price-label,decision-label,rules-state-banner}.tsx`; `components/features/dashboard/unknown-odoo-values-banner.tsx`; test `tests/unit/pages/rules-standard-pages.test.ts`, `tests/e2e/rules-browser.spec.ts`.
- Sửa: `app/(pages)/{rules,reports}/page.tsx`, `app/(pages)/page.tsx` (1 dòng), `components/features/rules-reports/{rules-viewer,report-form,rule-wrong-list}.tsx`, `lib/ui/job-result.ts`, `tests/unit/pages/pages-render-direct.test.ts` (ca Rules), `tests/e2e/accessibility.spec.ts` (+3 URL).
- i18n: `messages/{vi,en}/{rules,reports}.json` (§8, commit riêng); **blockedBy i18n 02**.
- Không đụng: `components/features/rules-reports/*.ts`, `lib/views/*`, `lib/odoo-values/**`, `worker/**`.

## Implementation Steps
1. Kiểm **plan quy tắc phase 07 (dữ liệu) completed** (frontmatter + `git log -- lib/views/rule-history-read-model.ts`) và phase 04 ở đây completed. Chưa → dừng.
2. Quy trình chung bước 1. 3. Năm lượt skill: `/rules`, `/rules/catalog`, `/rules/shared`, `/rules/history`, `/reports` (dữ liệu dev đã `rules:sync` để có bộ `python-sync`). 4. Cổng → dựng → probe ≤ 3 vòng mỗi route (`--stress` bảng 72 dòng, bảng lịch sử). 5. Banner dashboard + dòng kết quả job. 6. Kiểm chứng, commit (`feat(ui): build the rules pages …`, `… /reports …`, `… unknown Odoo values …`), báo Vi.

## Todo List
- [ ] Xác nhận plan quy tắc 07 + phase 04 xong
- [ ] 4 route `/rules` (tab, neo, lọc, banner trạng thái, khối Nguồn Python)
- [ ] Giá trị Odoo mới: khối lịch sử, banner dashboard, dòng kết quả job
- [ ] `/reports`
- [ ] Test trang + `rules-browser.spec` + axe 4 URL; log Vi

## Success Criteria
- Vitest trang quy tắc + `tests/unit/ui` xanh; `rules-browser.spec` xanh: `/rules` lọc `pack-bundle` → Lovepop Card Pack → 3-Pack $34/$41 → `PRICE-REF-PACK`; `/rules/catalog` → bấm `shared:seasons.occasions` → mục mùa vụ, dịp đúng thứ tự; `/rules/history` thấy bộ `python-sync`.
- `accessibility.spec` 4 URL `/rules*` 0 serious/critical; probe 5 route 0 mã `P` (light/stress).
- `T=bui; npm run ${T}ld` với `PDP_DATA_DIR` trỏ thư mục không tồn tại → thư mục vẫn không được tạo.
- `git diff --name-only` không có `*.ts` trong `rules-reports/`, `lib/views/`.

## Scope Contract
Changed: 4 route mới + `/reports`, banner dashboard, dòng kết quả job · Impacted: `pages-render-direct`, `accessibility.spec`, trang dashboard · Will verify: như trên · Deliberately skipped: view model/read model quy tắc (test ở plan quy tắc), đồng bộ Python.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Plan quy tắc 07 trễ | M | M | Các phase trang khác không chờ; 11 làm `/rules` cuối |
| View model thiếu trường | M | L | Hỏi chủ plan quy tắc, không tự sửa `*.ts` |
| Giẫm thư mục dashboard của 04 | L | M | Chỉ bắt đầu sau 04; chỉ 1 file mới + 1 dòng |

## Rollback
`git revert` từng commit route; trang về dạng cũ (danh sách file của phase 06 plan quy tắc).

## Security Considerations
Chỉ đọc; tham số lọc đã kiểm trong read model.

## Next Steps
Phase 11; plan quy tắc phase 08 mô tả các trang này trong spec/README.
