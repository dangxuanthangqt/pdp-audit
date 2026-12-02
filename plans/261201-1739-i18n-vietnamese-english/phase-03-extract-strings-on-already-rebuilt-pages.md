# Phase 03 — Trích chữ các trang đã dựng (UI 04–10)

## Context Links
- Quy trình từng trang: [page-phase-procedure.md §8](../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md) (bước, namespace, cách kiểm). Phase này chạy §8 cho các trang **đã dựng xong** — không chạy lại cổng dựng của skill.
- [phase-01](phase-01-next-intl-foundation-and-message-catalogs.md) (namespace, `formatInteger`, `i18n:scan`), [phase-02](phase-02-shell-shared-components-and-language-switch.md) (khoá `common.*`, `shell.*`, `errors.*` dùng lại)
- Plan UI: phase 04–10 đã commit (bảng phase ở [plan UI](../261201-1558-evondevkit-ui-ux-redesign/plan.md)); [phase-11](../261201-1558-evondevkit-ui-ux-redesign/phase-11-flow-review-compare-docs-e2e.md) chờ phase này.
- Plan hướng dẫn: [phase-03](../261201-2156-in-app-user-guide/phase-03-retrofit-hints-on-already-rebuilt-pages.md) chờ commit trích chữ dashboard.

## Overview
P2 · pending · 12.5h · **blockedBy i18n 02**. **Blocks UI 11, i18n 04, hướng dẫn 03.** Lý do có phase này: người dùng cho dựng UI 04–10 trước i18n 02 (01/12), nên bước §8 không làm trong từng phase UI mà gom về đây. Vi vẫn thấy y hệt (vi = chữ cũ từng ký tự).

## Khối lượng (đếm 02/12, dòng có chữ Việt ngoài chú thích)
| Route (commit riêng) | Namespace | File sở hữu | Dòng / file | Giờ |
|---|---|---|---|---|
| `/` | `dashboard` | `app/(pages)/page.tsx`, `components/features/dashboard/**` | 48 / 10 | 1.5 |
| `/collections`, `/collections/[handle]`, `/products/**` | `collections`, `collection-detail`, `listing`, `product-detail` | `app/(pages)/{collections,products}/**`, `components/features/{collections,collection-detail,listing,product-detail}/**` | 153 / 24 | 3 |
| `/season/**` | `season` | `app/(pages)/season/**`, `components/features/season/**` | 52 / 5 | 1 |
| `/mismatches` | `mismatches` | `app/(pages)/mismatches/**`, `components/features/mismatches/**` | 12 / 2 | 0.5 |
| `/image-check` | `image-check` | `app/(pages)/image-check/**`, `components/features/image-check/**` | 114 / 16 | 2 |
| `/sources`, `/settings` | `sources`, `settings` | `app/(pages)/{sources,settings}/**`, `components/features/{sources,settings}/**` | 91 / 12 | 1.5 |
| `/rules/**`, `/reports` | `rules`, `reports` | `app/(pages)/{rules,reports}/**`, `components/features/rules-reports/**` (gồm `*-view-model.ts`, `labels/`), `components/features/dashboard/unknown-odoo-values-banner.tsx` | 167 / 19 | 3 |
Tổng ≈ 640 dòng, 12.5h (ước cũ 10h; `/rules` từ 1h lên 3h vì UI 10 thành 4 trang). Không trích: `app/(pages)/design-system/**` (UI 11 xoá), `app/(pages)/open/route.ts` (route, không có chữ giao diện).

## Key Insights
- Thứ tự theo rủi ro tăng dần, mỗi route một commit: mismatches → season → dashboard → sources/settings → image-check → collections → rules/reports. Route nhỏ đi trước để dò quy ước, rules đi cuối vì nhiều view model `.ts` sinh nhãn.
- View model `.ts` trong `components/features/**` (vd. `rule-catalog-view-model.ts`, `rule-label-keys.ts`) sinh nhãn ở chỗ không gọi hook được: theo lối `lib/ui` của i18n 02 — trả khoá + tham số, component dịch. Không chuyển chữ dữ liệu (tên/mã quy tắc, giá trị Odoo, lý do kiểm tra) thành khoá.
- Chữ quy tắc mà phase 06 plan quy tắc đã đổi trong `components/features/{settings,season,collection-detail}` (`ad86fa8`) là chữ giao diện → trích như thường.
- Ô Combobox (plan `261202-0104`): commit trước i18n 02 thì chữ của nó (`components/ui/combobox.tsx`) đã qua khoá ở i18n 02; nhãn/placeholder truyền từ trang trích ở đây.
- `prepare-step.tsx`: `toLocaleString('en-US')` → `formatInteger` (§8 bước 2).
- `count(n, unit)` ở `format.ts`: thay bằng ICU ở từng trang; xoá hàm để i18n 04.
- **Bàn giao từ i18n 02 (reviewer 02/12):**
  - `formatDuration` (`components/features/shared/format.ts:18-20`, chữ "giờ/phút/giây") chỉ `sources/job-history.tsx` gọi → làm ở route sources/settings: trả phần (`{h, m, s}`) như `ageParts`, khoá `common.duration.*` hoặc `sources.*`, sửa `tests/unit/ui/format-duration.test.ts` chỉ chỗ gọi.
  - 6 chỗ toast còn đọc `error.message` (bản EN ra tiếng Việt) → đổi sang `useErrorText()`: `settings/backup-button.tsx:22`, `product-detail/product-checks-table.tsx:26`, `sources/odoo-upload-form.tsx:59`, `listing/product-header-cells.tsx:145`, `image-check/image-feedback-item.tsx:43`, `listing/deferred-check-details.tsx:32`.
  - `ScanJobForm` (sources) in thẳng `jobDisabledReason(rules)` → dịch như `JobLauncher` (so với `RULES_INVALID_REASON`).
  - `app/(pages)/season/[slug]/page.tsx`: `Mùa ${view.title}` → khoá `season`.
  - `lib/ui/search-normalize.ts:7` `/đ/g` là dữ liệu bỏ dấu → mục allowlist ở i18n 04, không trích.
  - Thiếu test: `useErrorText` (mã dịch / câu server giữ nguyên) và số nhiều EN của `useRelativeAge` — thêm khi đụng tới.

## Requirements
Như §8 bước 1–3 cho từng route trong bảng. Không đổi `role`/tên truy cập tiếng Việt mà E2E dùng; không sửa spec E2E; không đụng `lib/**`, `load-*.ts`, `app/api/**`, namespace của route khác, `messages/{vi,en}/index.ts`.

## Implementation Steps
1. `git log --oneline -- i18n messages` xác nhận i18n 01 + 02 đã commit; cây làm việc sạch (Combobox đã commit hoặc chưa bắt đầu).
2. Mỗi route theo thứ tự ở Key Insights: trích → viết `en` → kiểm §8 bước 4 → commit `feat(i18n): <route> strings through messages`.
3. Sau commit dashboard: báo plan hướng dẫn phase 03 mở khoá.
4. Sau route cuối: `npm run i18n:scan -- app components/features` chỉ còn dòng của `design-system` (UI 11 xoá) và chữ dữ liệu → ghi danh sách vào report cho i18n 04 làm allowlist.
5. Kiểm toàn bộ (Success Criteria).

## Todo List
- [ ] mismatches · season · dashboard
- [ ] sources/settings · image-check (`formatInteger`)
- [ ] collections + detail + product
- [ ] rules (4 trang) + reports + banner Odoo
- [ ] Quét toàn bộ, danh sách cho allowlist; kiểm toàn bộ

## Success Criteria
Mỗi commit: §8 bước 4 xanh. Cuối phase: `npm run typecheck && npm run lint && npm test` mã 0 (gồm `message-catalog-parity`); `E2E_PYTHON_DB=<snapshot> npm run test:e2e` đủ spec mã 0 **không sửa spec**; build mã 0; ảnh EN 1280 + 375 mọi route không tràn; `git diff --name-only` không chạm `lib/**`, `app/api/**`, `worker/**`.

## Scope Contract
- **Changed**: chữ giao diện 7 nhóm route → khoá trong namespace của route; `en` mới; `prepare-step` dùng `formatInteger`.
- **Impacted**: test trang (`tests/unit/ui/*`, `pages-render-read-model`, `image-check-page`), spec E2E theo route, test khớp khoá.
- **Will verify**: mỗi route — test trang + spec E2E của route + `i18n:scan`; cuối phase — `npm test` đủ + E2E đủ + build (nhiều route, fail open).
- **Deliberately skipped**: axe EN, E2E đổi ngôn ngữ, guard chữ cứng (i18n 04); parity nghiệp vụ (không chạm `lib/checks`, chứng minh bằng `git diff --name-only`).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Lệch một ký tự vi → E2E đỏ | M | M | Chép nguyên chuỗi; spec route chạy trước mỗi commit |
| Dịch nhầm dữ liệu quy tắc/Odoo ở trang `/rules` | M | M | Chỉ trích chuỗi literal trong code; giá trị từ DB/view model dữ liệu giữ nguyên; review diff `rules` |
| Giẫm file với plan khác (Combobox, hướng dẫn 03, quy tắc 06/07) | M | M | Bước 1 đòi cây sạch; hướng dẫn 03 chỉ chạy sau commit dashboard; UI 11 chờ phase này |
| Chữ Anh dài vỡ bảng/chip | M | L | Ảnh EN mỗi route; rút gọn chữ, không thêm CSS |

## Rollback
`git revert` commit của route lỗi; route khác không ảnh hưởng (namespace tách file).

## Security Considerations
Không có đầu vào mới; chuỗi dịch render dạng text, không `dangerouslySetInnerHTML`.

## Next Steps
Mở UI 11 và hướng dẫn 03 (sau commit dashboard); i18n 04 chờ UI 11.
