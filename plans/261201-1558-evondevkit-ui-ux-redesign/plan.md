---
title: "Dựng lại toàn bộ UI/UX pdp-audit-web theo gu skill evondevKit (/evon:ui-ux)"
description: "Bỏ style cũ, dựng lại design system, khung app, component dùng chung và mọi màn theo gu skill evon:ui-ux; không giữ gì của theme cũ (cả màu nhấn lovepop và logo); nghiệp vụ giữ 1:1."
status: in-progress
priority: P2
effort: 102.5h
branch: main
tags: [ui, ux, design-system, evondevkit, tailwind, light-only, a11y]
created: 2026-12-01
work_type: feature
spec_waived: "Bỏ qua spec (Recommended)"
blockedBy: [261201-1055-unified-rule-standard, 261201-1739-i18n-vietnamese-english, 261201-2156-in-app-user-guide]
blocks: [261201-1055-unified-rule-standard, 261201-1739-i18n-vietnamese-english]
relatedPlans: [261130-1751-nextjs-pdp-audit-port, 261201-1055-unified-rule-standard, 261201-1739-i18n-vietnamese-english, 261201-2156-in-app-user-guide]
---

# Dựng lại UI/UX theo gu skill evondevKit

App `pdp-audit-web/` (git root). Công cụ: skill Claude Code `evon:ui-ux` (plugin `evon@evondevkit`, không phải gói npm). Lối của skill: **dựng lại theo gu skill, bỏ style cũ** (`references/review.md`), riêng nền đi lối **design system trước** (`references/system.md` D9). Skill chỉ lo giao diện; nghiệp vụ, câu chữ, handler, loader giữ nguyên. Mọi lần chạy skill ở **main session** (cổng duyệt tương tác), không giao subagent nền.

## Phases

| Phase | Name | Status |
|---|---|---|
| 00 | [Chuẩn bị: plugin, dữ liệu dev, ảnh baseline, `DESIGN.md`](phase-00-setup-plugin-baseline-design-md.md) (5h) | completed (`420aeba`) |
| 01 | [Design system D9: token, bảy nguyên tố, `/design-system`, logo mới, hai cổng duyệt](phase-01-design-system-tokens-and-primitives.md) (14h) | completed (`eb1916b`; tester 13/13 E2E, reviewer 8/10) |
| 02 | [Khung app + lớp nổi (drawer, toast)](phase-02-app-shell-and-overlays.md) (7h) | completed (`eb0ad8a`; E2E 13/13, reviewer W1 W2 đã sửa) |
| 03 | [Component dùng chung nặng (+ `rule-status.tsx`, regex `app/error.tsx`)](phase-03-shared-heavy-components.md) (12.5h) | completed (`51c4ef9`; E2E 13/13, 10k dòng OK; rule-status + regex `app/error.tsx` chờ plan quy tắc đổi định dạng lỗi) |
| 04 | [Dashboard `/` Mint sương + chuyển động B + read model sức khoẻ catalog](phase-04-dashboard-page.md) (9h) | completed (`8d5b32a` read model, `5a66e75` UI; E2E 13/13; trích chữ dời sang plan i18n) |
| 05 | [Collections → collection detail → product detail](phase-05-collections-collection-detail-product-pages.md) (12h) | completed (`acb4d39`, `f83b7e7`, `c81cd6e`; E2E 13/13; trích chữ dời sang plan i18n) |
| 06 | [Season `/season`, `/season/[slug]`](phase-06-season-pages.md) (4h) | completed (`6912a59`, `14e51df`; chữ quy tắc `ad86fa8`; E2E 13/13) |
| 07 | [Sản phẩm lệch nguồn `/mismatches`](phase-07-mismatches-page.md) (3h) | completed (`20e228d`; E2E 13/13) |
| 08 | [Kiểm tra ảnh `/image-check`](phase-08-image-check-page.md) (6h) | completed (`d6c8d50`; E2E 13/13) |
| 09 | [Nguồn dữ liệu + Cài đặt](phase-09-sources-and-settings-pages.md) (6h) | completed (`6e98d64`, `8ba1f50`; E2E 13/13) |
| 10 | [Dựng 4 trang `/rules` + hiển thị giá trị Odoo mới + `/reports`](phase-10-rules-and-reports-pages.md) (16h) | completed (`776fa99`, `58287df`, `b8c3370`, `14369ef`; E2E 20/20) |
| 11 | [Soi luồng, so bản gốc (V6), docs, E2E + axe toàn bộ](phase-11-flow-review-compare-docs-e2e.md) (8h) | completed 02/12 (`f3d5376`…`35ea0fe`, `276bc34`, `/guide` `9da2ca0`…`4d26522`) — còn 1 dòng `parallel-run-log.md` khi so thật |

Quy trình chung cho phase trang 04–10: [page-phase-procedure.md](page-phase-procedure.md) (lệnh mẫu, cổng `ok`/`bỏ N`, Scope Contract, kiểm chứng, commit, báo Vi).

## Phụ thuộc
- Trong plan: `00 → 01 → 02 → 03 → (04 ∥ 05 ∥ 07 ∥ 08 ∥ 09)`; `05 → 06` (season dùng `listing/*` của 05); `10` chờ `03` + `04` + **plan quy tắc phase 07 (dữ liệu)**; `11` chờ tất cả.
- **Plan quy tắc `261201-1055`** (01–06 xong, merge `4a16787`). Hai chiều: phase 10 ở đây `blockedBy` phase 07 kia (dữ liệu/view model); phase 08 kia (docs) `blockedBy` phase 10 ở đây (mô tả các trang đã dựng). Phase 06 kia đổi chữ trong `components/features/{settings,season,collection-detail}/*` → luật tránh giẫm ở page-phase-procedure.
- **Plan i18n `261201-1739`** (thêm 01/12): i18n 01 chờ 02 ở đây (sửa `lang`/provider trong `app/layout.tsx`), chạy song song 03; i18n 02 chờ 03 (trích chữ khung + component dùng chung); **04–10 chờ i18n 02** và làm thêm [§8 page-phase-procedure](page-phase-procedure.md) (commit chữ riêng, +≈10h tính ở plan i18n); **Cập nhật 02/12:** 04–10 đã dựng trước i18n 02, chữ trang trích gom vào i18n 03 (mới); **11 chờ i18n 03**; i18n 04 (chặn chữ cứng, cũ là 03) chờ 11.
- **Plan hướng dẫn `261201-2156`** (thêm 01/12): phase trang 05–10 làm thêm [§9 page-phase-procedure](page-phase-procedure.md) (mô tả trang + bước tiếp ở trạng thái rỗng); **11 chờ phase 04 kia** (`/guide`) và đưa `/guide` vào soi luồng, V6, axe.
- **Plan port `261130-1751`** (phase 10 chờ người: chạy song song, Vi ký). Không chặn; E2E dùng role/tên truy cập, giữ nguyên thì spec không phải sửa; Vi được báo theo từng màn.
- Điều chỉnh so với đề xuất ban đầu: `/reports` dời từ nhóm sources/settings sang phase 10 (cùng thư mục `components/features/rules-reports/**` mà phase 07 kia sở hữu); season tách sau 05 (dùng chung `listing/*`); khung (02) đi sớm, lệch D7 của skill, vì token 01 đã đổi màu khung và phase 07 kia phải dựng trên khung mới.
- "Song song" 04/05/07/08/09 = file tách rời, thứ tự tuỳ ý. Cổng duyệt cần người → mặc định nối tiếp trong một phiên; chạy hai phiên chỉ khi mỗi phiên một worktree + một cổng dev riêng.

## Sở hữu file
00 `DESIGN.md` · 01 `../design-system/pdp-audit/{tokens.css,color-tokens.md}` (nguồn), `styles/tokens.css`, `app/globals.css`, `app/layout.tsx` (chỉ khối font), `components/ui/{button,input,select,checkbox,skeleton,empty-state,dialog}.tsx`, `lib/ui/cn.ts`, `app/(pages)/design-system/**`, `components/features/design-system/**`, `tests/unit/ui/{no-raw-hex,status-contrast,compiled-css,token-parser}*` · 02 `app/layout.tsx` (phần còn lại), `components/shell/**`, `components/ui/{drawer,toast}.tsx`, `lib/ui/nav-items.ts` (chỉ icon/nhóm, không đổi href/nhãn), `app/{error,global-error}.tsx` · 03 `components/{data-table,status,jobs,media}/**`, `components/features/shared/**` trừ `api-client.ts`, `load-result.ts`, `format.ts`; `lib/ui/{status-meta,review-meta}.ts` (chỉ icon/tone, không đổi nhãn/giá trị) · 04 `app/(pages)/page.tsx`, `components/features/dashboard/**`, `lib/views/dashboard-health.ts` (mới), `lib/views/{dashboard,types}.ts` (chỉ thêm trường `health`, `reviews`), `tests/unit/views/dashboard-health.test.ts` · 05 `app/(pages)/{collections,products}/**`, `components/features/{collections,collection-detail,listing,product-detail}/**` · 06 `app/(pages)/season/**`, `components/features/season/**` · 07 `app/(pages)/mismatches/**`, `components/features/mismatches/**` · 08 `app/(pages)/image-check/**`, `components/features/image-check/**` · 09 `app/(pages)/{sources,settings}/**`, `components/features/{sources,settings}/**` · 10 `app/(pages)/{rules,reports}/**`, `components/features/rules-reports/*.tsx` (không `*.ts`), `components/features/dashboard/unknown-odoo-values-banner.tsx` + 1 dòng `app/(pages)/page.tsx` (sau 04), `lib/ui/job-result.ts`, `tests/e2e/rules-browser.spec.ts` · 03 thêm `components/features/shared/rule-status.tsx` và ngoại lệ `app/error.tsx` (regex lỗi quy tắc) · 11 xoá `app/(pages)/design-system/**` + `components/features/design-system/**` (trang tạm), `docs/design-system.md`, 1 dòng/màn `docs/parallel-run-log.md`, `tests/e2e/accessibility.spec.ts`, `DESIGN.md`.
Không phase nào đụng: `lib/{checks,rules,views,db,scan,season,sources,jobs}/**` (ngoại lệ duy nhất: phase 04 thêm trường vào read model dashboard, quyết định 8), `app/api/**`, `worker/**`, `scripts/**`, loader `load-*.ts`, `docs/pdp-check-mechanism.html`, `docs/spec/**`, file test quy tắc chưa commit.

## Quyết định 2026-12-01 (người dùng chốt, không hỏi lại)
1. Lối dựng lại theo gu skill, **không giữ lại gì của theme cũ** (đổi lần 2, cùng ngày: bỏ cả màu nhấn đỏ lovepop `#CE3537` và logo cũ). **Logo (đổi lần 3, 01/12):** dùng dấu tim chính thức của Lovepop, giữ đỏ gốc; sidebar = dấu tim + "PDP Audit". Màu nhấn, font, bộ mặt do skill khuyên, chốt ở cổng D9; logo làm lại theo lối làm logo của skill (`components/logo.md`). Tên sản phẩm "PDP Audit" và câu chữ nghiệp vụ giữ nguyên (không phải theme).
2. Làm ngay, song song với chạy song song / Vi ký của plan port.
3. `/rules` làm trong plan này (phase 10), chờ phase 07 plan quy tắc.
4. Khung app (`app/layout.tsx`, `components/shell/nav-sidebar.tsx`, shell còn lại) do plan này sở hữu từ nay; đã sửa ràng buộc tương ứng ở plan quy tắc.
5. Nghiệp vụ 1:1: không đụng `lib/checks`, `lib/rules`, read model `lib/views` (trừ ngoại lệ ở quyết định 8), API, worker, schema DB. Tiếng Việt có dấu.
6. **Chỉ chế độ sáng** (01/12, đổi hai lần trong ngày): bỏ nút đổi theme và bỏ hẳn dark mode; UI lột xác hoàn toàn theo gu evon. WIP toggle đã gỡ khỏi code, bản dự phòng `dropped-theme-toggle-wip.patch`.
7. **Trang `/design-system` không giao cho Vi** (01/12): chỉ là trang tạm cho cổng duyệt phase 01–03, phase 11 xoá trước khi giao.
8. **Mint sương + dashboard chuyển động B + nới phạm vi phase 04** (01/12): cả app theo bộ mặt Mint sương (`DESIGN.md`, mẫu `visuals/mint-dashboard-suggestion.html`); dashboard thêm chuyển động hướng B, chỉ dashboard (đè F23/F22, tắt khi reduced-motion, chỉ CSS + JS thuần, nguồn tham khảo phải miễn phí). Phase 04 được thêm trường `health` (nhóm sản phẩm không chồng nhau) và `reviews` vào read model `Dashboard`, chỉ thêm không đổi trường cũ, `npm test` đủ. Nút chính gradient xanh lá → xanh ngọc.
9. **Song ngữ vi/en** (01/12, plan `261201-1739`): next-intl, cookie `NEXT_LOCALE`, vi mặc định, URL không đổi; chữ trang trích trong phase trang (§8), vi giữ nguyên từng ký tự nên E2E không đổi.
10. **Chủ dự án 2026-12-01: tách phase 07 — plan quy tắc làm dữ liệu/view model, plan UI dựng 4 trang /rules + phần hiển thị giá trị Odoo mới** (phase 10 ở đây; banner dashboard do phase 10 sở hữu, đặt sau phase 04).

## Kiểm chứng tổng
Mỗi phase: typecheck + lint + test UI/trang liên quan + spec E2E liên quan + `accessibility.spec.ts` + probe skill (light, ≤3 vòng tới danh sách `P` trống) + ảnh trước/sau. 01, 02, 03, 11: `npm test` đủ và build (`T=bui; npm run ${T}ld`). Canh nghiệp vụ: `git diff --name-only` mỗi phase không chạm thư mục cấm; parity trong `npm test` xanh, không đổi kỳ vọng.
Done toàn plan: mọi route qua cổng skill; probe 0 mã `P` (hoặc mã giữ lại có lý do) ở light; axe 0 serious/critical trên mọi route; `no-raw-hex`, `status-contrast` (4.5:1 / 3:1) xanh; bảng V6 không còn dòng "Gốc hơn" chưa xử lý; `docs/design-system.md` + `DESIGN.md` khớp code.

## Rollback
Tag `ui-before-evon` ở phase 00. Mỗi phase một commit (phase trang: một commit/route) → `git revert`. Token nguồn ngoài git: khôi phục bằng `git show ui-before-evon:styles/tokens.css`.

## Câu hỏi mở
Cuối [phase-00](phase-00-setup-plugin-baseline-design-md.md#câu-hỏi-mở).
