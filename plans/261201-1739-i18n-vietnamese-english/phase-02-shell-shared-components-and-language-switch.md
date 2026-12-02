# Phase 02 — Trích chữ khung, component dùng chung, `lib/ui`; nút VI/EN

## Context Links
- [phase-01](phase-01-next-intl-foundation-and-message-catalogs.md), `docs/i18n.md`
- Nếu plan Combobox `261202-0104` đã commit: thêm `components/ui/combobox.tsx` (chữ "không tìm thấy", nhãn tìm…) vào phạm vi trích.
- Plan UI: [phase-02](../261201-1558-evondevkit-ui-ux-redesign/phase-02-app-shell-and-overlays.md), [phase-03](../261201-1558-evondevkit-ui-ux-redesign/phase-03-shared-heavy-components.md) (dựng dáng các file này trước)
- App (có chữ Việt, đã đếm): `components/shell/{app-shell,banner,nav-sidebar,rule-errors-panel}.tsx`, `components/ui/{button,dialog,toast}.tsx`, `components/data-table/{data-table,filter-bar,bulk-action-bar,selection-column}.tsx`, `components/status/{data-freshness,review-badge,review-status-select}.tsx`, `components/jobs/{job-progress,job-result-block}.tsx`, `components/media/image-lightbox.tsx`, `components/features/shared/{confirm-dialog,job-launcher,progress-bar,autosave-note,excel-download-link,load-problem,rule-status,stat-tile}.tsx` + `{api-client,load-result,format}.ts`, `lib/ui/{nav-items,status-meta,review-meta,relative-time,job-snapshot}.ts`, `app/{error,global-error}.tsx`
- Test bị chạm API: `tests/unit/ui/{nav-and-time,app-shell,status-badge,filter-bar,status-contrast}.test.ts`

## Overview
P2 · pending · 6h · **blockedBy i18n 01 + UI 03** (commit). **Blocks i18n 03** (UI 04–10 đã dựng trước, chữ trang trích ở i18n 03). Chữ của mọi thứ trang ráp lại đi qua khoá; thêm nút VI/EN; nhãn trạng thái/menu thành khoá. Vi vẫn thấy y hệt (vi = chữ cũ từng ký tự).

## Key Insights
- `lib/ui/*` là module thuần, dùng ở cả server lẫn client, không gọi hook được. Lối: bỏ trường `label` khỏi `STATUS_META`/`REVIEW_META` (khoá = chính giá trị `CheckStatus`/`ReviewStatus`: `common.status.PASS`…), `NavItem.label` → `NavItem.key`; `breadcrumbsForPath`/`detailCrumbs` nhận hàm tra nhãn; thời gian tương đối: `ageParts(from, now)` → `{unit, count}`, component gọi `t('common.relativeTime.<unit>', {count})` (ICU số nhiều cho EN).
- `lib/db/worker-lock.ts` có `formatAge` riêng (tiếng Anh, log) — không liên quan, không đụng.
- `api-client.ts`/`load-result.ts` sinh câu lỗi phía client (mạng, HTTP) → trả mã lỗi có sẵn + giá trị, component dịch; `error` chữ từ server (API) hiển thị nguyên văn (không dịch payload API). `RULES_STALE`/`RULES_EMPTY` từ `lib/rules`: nếu dữ liệu tới UI có mã → `errors.rules.<mã>`, không có mã → hiện câu server như cũ.
- Tiêu đề Excel/tên file tải do server đặt → `excel-download-link.tsx` chỉ dịch nhãn nút.
- `count(n, unit)` ở `format.ts` (không số nhiều) chỉ còn dùng ở trang → để nguyên tới khi trang trích xong; phase 03 xoá nếu hết người gọi.
- `global-error.tsx` thay `<html>`, không có provider: chữ song ngữ tĩnh, `lang="vi"` + khối `lang="en"` (quyết định 3).
- Nhãn đang là tiếng Anh sẵn (Dashboard, Collections, Season) vẫn vào khoá; vi giữ nguyên chữ hiện tại.

## Requirements
- Nút VI/EN ở khung (chân sidebar, và trong menu thu < `lg`): `<form action={setLocaleAction}>`, hai `<button name="locale" value="vi|en">` chữ "VI"/"EN", `aria-label` "Tiếng Việt"/"English" với `lang` tương ứng, `aria-pressed` ở locale đang dùng, nhóm `role="group"` có nhãn `shell.language.label`. Chạy được không JS. Dùng `Button` của UI 01, không dựng nút mới; ≥ 24px vùng bấm.
- Mọi chữ hiển thị/`aria-label`/`title`/`alt` trong file ở Context Links qua khoá; en đủ khoá.
- Không đổi props công khai của component trừ chỗ ghi ở Key Insights; không đổi `role`/tên truy cập tiếng Việt mà E2E dùng.

## Architecture
`messages/{vi,en}/common.json` (ui, bảng, trạng thái, job, ảnh, khối shared, `relativeTime`) · `shell.json` (menu, breadcrumb, skip link, banner, `language`, `metadata`) · `errors.json` (`app/error`, lỗi client, `rules.RULES_STALE|RULES_EMPTY`). Server component: `getTranslations`; client: `useTranslations`. Hàm `lib/ui` không import next-intl.

## Related Code Files
- Tạo: `components/shell/locale-switch.tsx`.
- Trích thêm (plan Combobox `261202-0104`, chưa commit): `components/ui/combobox.tsx` + `combobox-panel.tsx` và chữ `searchPlaceholder`/`emptyText`/`placeholder` truyền ở 7 ô dài (report-form, prepare-step, import-step, FilterBar `searchable`).
- Sửa: file ở Context Links; `messages/{vi,en}/{common,shell,errors}.json`; test `tests/unit/ui/*` **chỉ** chỗ gọi API `lib/ui` đổi chữ ký (kỳ vọng chữ Việt giữ nguyên).
- Không đụng: `components/features/<trang>/**` (UI 04–10), `rate-limit-banner.tsx`, `lib/db/**`, `lib/rules/**`.

## Implementation Steps
1. `git log` xác nhận UI 03 + i18n 01 đã commit; rebase `main`.
2. `lib/ui`: đổi meta/nav/relative-time như Key Insights; sửa nơi gọi trong file của phase này.
3. Trích theo thư mục: `ui` → `data-table` → `status` → `jobs` → `media` → `features/shared` → `shell` → `app/error`; sau mỗi thư mục `npx vitest run --config vitest.required.ts tests/unit/ui`.
4. `stat-tile.tsx`: `formatInteger` thay `toLocaleString('en-US')`.
5. `locale-switch.tsx` + gắn vào `nav-sidebar.tsx`.
6. `global-error.tsx` song ngữ tĩnh.
7. Viết `en` cho ba namespace; `npm run i18n:scan -- components/{ui,data-table,status,jobs,media,shell} components/features/shared lib/ui app/error.tsx` → 0 dòng (chú thích được bỏ qua).
8. Kiểm chứng; probe skill nhẹ (`/evon:ui-ux` chỉ probe, không cổng dựng lại) `/` ở 375 + 1280 cả `NEXT_LOCALE=en`: nút VI/EN không tràn, nhãn EN không vỡ sidebar.
9. Commit `feat(i18n): shell, shared components and language switch through messages`.

## Todo List
- [ ] `lib/ui` → khoá
- [ ] Trích 7 thư mục + app/error, global-error
- [ ] `stat-tile` → `formatInteger`
- [ ] Nút VI/EN
- [ ] en 3 namespace; `i18n:scan` sạch
- [ ] Test + E2E + probe; commit

## Success Criteria
`npm run typecheck && npm run lint && npm test` mã 0; `E2E_PYTHON_DB=<snapshot> npm run test:e2e` đủ spec mã 0 **không sửa spec**; build mã 0; `i18n:scan` trên file phase 0 dòng; bấm EN trên `/` → `lang="en"`, menu "Settings", trạng thái "Passed"…; bấm VI → về như cũ; tắt JS vẫn đổi được.

## Scope Contract
- **Changed**: chữ của khung + component dùng chung + nhãn `lib/ui` chuyển sang khoá; nút đổi ngôn ngữ; số ở `stat-tile`.
- **Impacted**: mọi route (khung, bảng, trạng thái ở khắp nơi), test UI/trang, mọi spec E2E (tên truy cập).
- **Will verify**: `npm test` đủ + E2E đủ (component nằm trong mọi luồng — fail open); probe 2 khổ × 2 locale.
- **Deliberately skipped**: chữ riêng từng trang (i18n 03); axe EN (i18n 04); parity (`lib/checks` không chạm, `git diff --name-only` chứng minh).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Đổi chữ ký `lib/ui` làm đỏ test hành vi | M | M | Chỉ sửa chỗ gọi; kỳ vọng chữ giữ; review diff test |
| Lệch một ký tự vi (dấu, khoảng trắng) → E2E đỏ | M | M | Chép nguyên chuỗi; E2E đủ trước commit |
| Lỗi client mất ngữ cảnh khi tách mã/câu | L | M | `shared-client.test.ts` + `job-result-panels.test.ts` xanh |
| Nút VI/EN lệch gu UI 02 | M | L | Dùng `Button` sẵn; UI 11 soi luồng có khung |

## Rollback
`git revert` commit phase (UI 04+ chưa bắt đầu thì an toàn; đã bắt đầu → xem plan.md).

## Security Considerations
Nút đổi chỉ gửi `vi|en` tới action đã kiểm allowlist; chuỗi dịch render dạng text.

## Next Steps
Mở [phase-03](phase-03-extract-strings-on-already-rebuilt-pages.md) (trích chữ các trang đã dựng) và plan hướng dẫn phase 04 (`/guide`).
