---
title: "Song ngữ Việt (mặc định) – Anh cho pdp-audit-web bằng next-intl"
description: "Nền next-intl không định tuyến theo locale (cookie NEXT_LOCALE, vi mặc định), trích chữ khung + các trang đã dựng, chặn chữ Việt cứng ở cuối."
status: in-progress
priority: P2
effort: 30.5h
branch: main
tags: [i18n, next-intl, ui]
created: 2026-12-01
work_type: feature
spec_waived: "Bỏ qua spec SDD (Recommended) — theo các plan cùng dự án"
relatedPlans: [261201-1558-evondevkit-ui-ux-redesign, 261201-1055-unified-rule-standard, 261130-1751-nextjs-pdp-audit-port, 261201-2156-in-app-user-guide]
blockedBy: [261201-1558-evondevkit-ui-ux-redesign]
blocks: [261201-1558-evondevkit-ui-ux-redesign, 261201-2156-in-app-user-guide, 261202-0025-rule-import-and-editing]
---

# Song ngữ Việt – Anh (next-intl)

App `pdp-audit-web/` (git root, `main`). Thư viện **next-intl 4.16.2** (npm `latest`, sửa 2026-11-25; peer `next ^16`, `react ^19`; v4 chỉ ESM, TS ≥ 5; `NextIntlClientProvider` tự thừa hưởng messages/formats từ `i18n/request.ts`). Lối **không định tuyến theo locale** (next-intl.dev/docs/getting-started/app-router/without-i18n-routing): URL giữ nguyên, locale đọc từ cookie `NEXT_LOCALE`, thiếu/lạ → `vi`. `<html lang>` theo locale. Nút VI/EN trong khung gọi server action đặt cookie → Next tự dựng lại trang.

Chỉ dịch chữ giao diện. **Không dịch**: lý do kiểm tra, tên/mã quy tắc, dữ liệu Odoo/sản phẩm, định dạng lưu DB (`lib/db/time.ts`), tiêu đề Excel, payload lỗi API/worker. Không đụng `lib/{checks,rules,views,db,scan,season,sources,jobs}/**`, `app/api/**`, `worker/**`, `proxy.ts`. Parity 1651/1651, 249/249 giữ nguyên.

## Phases

| Phase | Name | Status |
|---|---|---|
| 01 | [Nền next-intl, kho messages theo namespace, test khớp khoá](phase-01-next-intl-foundation-and-message-catalogs.md) (6h) | completed (`3697711`; 4478 test, E2E 21/21, reviewer 8/10: W1–W4 đã sửa) |
| 02 | [Trích chữ khung, component dùng chung, `lib/ui`; nút VI/EN](phase-02-shell-shared-components-and-language-switch.md) (6h) | completed (`2443ee3`; 4480 test, E2E 21/21, EN 375/1280 không tràn; nút đọc "VI (Tiếng Việt)" vì axe 2.5.3) |
| 03 | [Trích chữ các trang đã dựng (UI 04–10), mỗi route một commit](phase-03-extract-strings-on-already-rebuilt-pages.md) (12.5h) | completed (`0b0ceb4` mismatches, `af11aa7` season, `039b147` dashboard, `aa05f32` sources/settings, `10947c2` image-check, `ab2d826` collections, `6f50d20` rules/reports; sửa review `3ae8535`, `7f3d2ce`; 4481 test, E2E 21/21, EN 375/1280 mọi route không tràn) |
| 04 | [Chặn chữ Việt cứng, E2E đổi ngôn ngữ, axe EN, soát bản Anh, docs](phase-04-hardcoded-vietnamese-guard-e2e-and-docs.md) (6h) | pending |

Cập nhật 02/12: UI 04–10 đã dựng xong trước i18n 02 (người dùng cho phép 01/12), nên bước §8 của [page-phase-procedure](../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md) gom thành phase 03 (ước lại theo số dòng chữ thật: 10h → 12.5h). Phase chặn chữ cứng cũ thành phase 04.

## Phụ thuộc (đan với plan UI `261201-1558`)
`[Combobox 261202-0104 commit] → i18n 01 → i18n 02 → i18n 03 (trích trang) → UI 11 → i18n 04`. UI 02/03/04–10 đã xong.
- Combobox: đang dở trong cây làm việc, sửa `filter-bar.tsx`, `listing-filter-bar.tsx`, `report-form.tsx`, `import-step.tsx`, `prepare-step.tsx`, `/rules/history` — đều là file i18n 02/03 trích → commit Combobox trước i18n 01 (cây sạch), không chạy xen.
- i18n 03 chặn UI 11 (UI 11 soi luồng có thể sửa file trang → đi sau để không giẫm, và soi luôn bản đã trích). i18n 04 chờ i18n 03 + UI 11.
- i18n 01 chờ UI 02 vì `app/layout.tsx` thuộc UI 01 (khối font, đang sửa dở trong cây làm việc) + UI 02 (phần còn lại). File của i18n 01 không giao với UI 03 → chạy song song.
- i18n 02 chờ UI 03: sửa lại đúng các file UI 02/03 vừa dựng (khung, `components/{ui,data-table,status,jobs,media}`, `features/shared`, `lib/ui`) — tuần tự, không giẫm. 
- Plan quy tắc `261201-1055`: không chặn cứng. Phase 07 kia: nếu i18n 01 đã commit khi bắt đầu thì chữ mới qua khoá namespace `rules`/`odooValues`; chưa thì viết chữ thường, i18n 03 trích. Phase 06 kia: sửa chữ ở file đã trích → sửa giá trị trong `messages/{vi,en}`. Ghi chú đã thêm vào hai phase kia.
- Plan port `261130-1751`: không đụng.
- Plan hướng dẫn `261201-2156` (thêm 01/12): phase 04 kia (`/guide`) chờ i18n 01 + 02 (chạy song song i18n 03 được, file tách); namespace `guide` tạo sẵn ở i18n 01; phase 03 kia chờ commit trích chữ dashboard trong i18n 03.

## Sở hữu file
01 `package.json`/`package-lock.json` (next-intl, script `i18n:scan`), `next.config.ts`, `i18n/**`, `messages/{vi,en}/index.ts`, tạo sẵn 17 file namespace rỗng (gồm `guide` cho plan `261201-2156`) `messages/{vi,en}/*.json`, `app/layout.tsx` (chỉ `lang`, provider, `generateMetadata`), `scripts/i18n/**`, `tests/helpers/i18n/**`, `vitest.config.ts` (`setupFiles`), `vitest.required.ts` (+1 glob), `tests/unit/i18n/{message-catalog-parity,locale-resolution}.test.ts`, `docs/i18n.md` (mới) · 02 `components/shell/**` (+ `locale-switch.tsx` mới), `components/{ui,data-table,status,jobs,media}/**`, `components/features/shared/**`, `lib/ui/{nav-items,status-meta,review-meta,relative-time,job-snapshot}.ts`, `app/{error,global-error}.tsx`, `messages/{vi,en}/{common,shell,errors}.json`, test `tests/unit/ui/*` chỉ chỗ gọi API `lib/ui` đã đổi chữ ký · 03 file trang UI 04–10 + `components/features/rules-reports/**` (gồm `*.ts` view model) + `messages/{vi,en}/<namespace trang>.json` (bảng ở phase 03) · Phase 07 quy tắc: `messages/{vi,en}/{rules,odooValues}.json` (chỉ khi i18n 01 đã có) · 04 `tests/unit/i18n/no-hardcoded-vietnamese*`, `tests/e2e/locale-switch.spec.ts`, `messages/en/*.json` (soát chữ), `docs/i18n.md`, `DESIGN.md` (1 dòng), `AGENTS.md` (1 dòng ngoài khối Next), `docs/parallel-run-log.md` (1 dòng).
Tách mỗi namespace một file → không phase nào sửa chung một file messages.

## Quyết định
1. (Người dùng 2026-12-01, không hỏi lại) next-intl; cookie + nút VI/EN, vi mặc định, URL không đổi; chỉ chữ giao diện + định dạng hiển thị; nền trước, trích theo trang trong plan UI.
2. (Planner, đổi được) Số giữ `1,240` ở **cả hai** locale qua một hàm `formatInteger`; mốc giờ giữ dạng trung tính `YYYY-MM-DD HH:mm`. Lý do: test đơn vị + E2E (`dashboard.spec` dùng `toLocaleString('en-US')`, `'1,240'`, `'10,000'`) không được viết lại; Vi đang đối chiếu số với bản Python. Phần theo locale: thời gian tương đối, số nhiều, câu có số (ICU). Đổi vi sang `1.240` = một dòng + sửa 3 test → hỏi ở câu hỏi mở.
3. (Planner) `global-error.tsx` hiện chữ song ngữ tĩnh (không có layout/provider; cookie giữ `httpOnly`).

## Kiểm chứng tổng
Mỗi phase: typecheck + lint + `npm test` (có test khớp khoá vi/en) + E2E liên quan (tiếng Việt, mặc định) xanh không sửa kỳ vọng; `git diff --name-only` không chạm thư mục cấm. Done toàn plan: `no-hardcoded-vietnamese` xanh với allowlist có lý do; `locale-switch.spec` + axe EN 0 serious/critical; build xanh; Vi không thấy gì đổi khi không bấm EN.

## Rollback
Mỗi phase/route một commit riêng (bước i18n của trang tách khỏi commit dáng UI) → `git revert`. Sau khi trang đầu tiên đã trích thì không gỡ riêng i18n 01 được; sự cố bản Anh → ẩn nút EN (1 dòng ở `locale-switch.tsx`), vi vẫn chạy.

## Câu hỏi mở
Cuối [phase-04](phase-04-hardcoded-vietnamese-guard-e2e-and-docs.md#câu-hỏi-mở).
- 01/12 (plan UI): UI 04–10 làm trước i18n 02 → trích chữ trang chuyển về plan này. **Đã xử lý 02/12** bằng phase 03.
