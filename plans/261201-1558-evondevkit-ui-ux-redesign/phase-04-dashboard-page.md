# Phase 04 — Dashboard `/` Mint sương + chuyển động hướng B (đã duyệt) + nới phạm vi read model

## Context Links
- [page-phase-procedure.md](page-phase-procedure.md) (bắt buộc đọc trước)
- **Mẫu đã duyệt (nguồn sự thật cho bố cục + chuyển động):** `visuals/mint-dashboard-suggestion.html`, tab **Mint sương** (bố cục, màu, chuyển động). `visuals/dashboard-direction-a-vs-b.html` chỉ còn là lịch sử
- `DESIGN.md` mục Người dùng dặn (hướng B, chỉ dashboard, đè F23 + F22, tắt khi `prefers-reduced-motion`, chỉ CSS + JS thuần)
- Skill: `references/review.md` (dựng lại theo gu skill), `references/layouts/app.md`, `references/styles.md` (P7 nổi), `references/rules-color.md` (M4, M7)
- App: `app/(pages)/page.tsx`, `components/features/dashboard/*`, `lib/views/{dashboard,types,status-counts}.ts`
- Test: `tests/unit/pages/{dashboard-missing-references-links,pages-render-direct,pages-render-read-model}.test.ts`; E2E `tests/e2e/{dashboard,done-reopen}.spec.ts`, `accessibility.spec.ts` (region "Số liệu tổng"); parity `tests/parity/*` (kiểm có so `views.dashboard` không)

## Overview
P2 · pending · **9h** (4h giao diện + 5h read model) · song song được với 05/07/08/09. Người dùng chốt 2026-12-01: **Mint sương** (màu, bố cục), **chuyển động hướng B**, và **nới phạm vi phase này** để thêm số liệu dashboard cần.
Bố cục (mẫu Mint sương): dải job đang chạy · khối "Sức khoẻ catalog" có vòng tròn % không cần xử lý · khối "Sức khoẻ catalog" (số lớn + thanh trạng thái chia nhóm không chồng nhau, bấm đoạn để lọc) · 4 ô review/Done · "Collection nhiều lỗi nhất" dạng bản đồ nhiệt · "Việc cần làm" · tuổi dữ liệu. Giữ các khối đang có (thiếu tham chiếu, Done bị mở lại, ô mở collection, panel mùa vụ của 06) — đặt lại chỗ, không bỏ.

## Key Insights
- `Dashboard` read model **đã có**: `tiles` (audited, fail, manual, no_reference, pending_images, needs_fix, done), `collections[]` có `fail`, `products` → bản đồ nhiệt dựng từ dữ liệu sẵn có, không cần truy vấn mới.
- **Thiếu** (lý do nới phạm vi): (1) nhóm sản phẩm **không chồng nhau** cho thanh trạng thái — golden: 1.581 = 1.400 không cần xử lý + 29 có lỗi + 141 còn kiểm thủ công + 11 chỉ thiếu tham chiếu (tổng theo từng loại chồng nhau: manual 152, noref 19); (2) số review `OK` / `FIXED` (hiện chỉ có `needs_fix`).
- Thêm trường là **thay đổi hợp đồng** `lib/views/types.ts` → an toàn bắt buộc: chạy `npm test` đủ (gồm parity). Chỉ **thêm** trường, không đổi/xoá trường cũ, không đổi nghĩa `tiles.*`.
- Chuyển động hướng B (theo mẫu): khối hiện dần lệch 70ms, số đếm lên ~900ms ease-out, thanh mọc `scaleX`, ô nhiệt pop lần lượt, rê card/ô nhấc 2px + bóng, chấm job nhịp, thanh job ánh chạy. Khối chuyển động là Client Component nhỏ nhận **giá trị thuần** (ranh giới server/client, `docs/design-system.md`). `DataFreshness` cần `now` từ server.
- Phase 07 plan quy tắc thêm banner + 1 dòng `page.tsx` → bên sau rebase.

## Requirements
- Chức năng: read model trả thêm `health: { clean, fail, manual_only, noref_only }` (đếm sản phẩm theo ưu tiên fail > manual > noref) và `reviews: { ok, fixed, needs_fix }`; dashboard hiển thị đúng; đoạn thanh/legend dẫn tới danh sách lọc sẵn có (dùng URL lọc hiện có, không thêm route).
- Phi chức năng: tổng `health` = `tiles.audited`; truy vấn một lượt, không N+1; không đổi kết quả kiểm tra; số đếm lên dừng đúng giá trị server; `prefers-reduced-motion` → hiện ngay số cuối, không animation; không thư viện mới (`package.json` không đổi).
- Giữ region `aria-label="Số liệu tổng"`, chữ, link thiếu tham chiếu (URL storefront cấu hình), form mở collection. Số trong live region không được đọc từng bước đếm (đặt `aria-hidden` cho số đang chạy, giá trị cuối trong text ẩn).

## Architecture
`page.tsx` (server) → `load-dashboard.ts` → `views.dashboard()` (+ `health`, `reviews` từ module mới `lib/views/dashboard-health.ts`) → props thuần → panel server + client nhỏ (`count-up-number.tsx`, `enter-stagger.tsx` hoặc CSS thuần nếu đủ). Chuyển động bằng CSS keyframes + một hook `useCountUp` (~30 dòng, rAF), không framer-motion.

## Related Code Files
- Tạo: `lib/views/dashboard-health.ts` (truy vấn nhóm + review, < 200 dòng); `tests/unit/views/dashboard-health.test.ts` (DB test: chồng nhau fail+manual, manual+noref, sạch; tổng = audited); `components/features/dashboard/{catalog-health-panel,collection-heatmap,todo-queue,job-strip,count-up-number}.tsx`; CSS chuyển động trong file module hoặc `app/globals.css` khối `@layer components` riêng cho dashboard.
- Sửa: `lib/views/types.ts` (**thêm** `health`, `reviews` vào `Dashboard`), `lib/views/dashboard.ts` (gọi module mới), `app/(pages)/page.tsx`, `components/features/dashboard/*` hiện có, test render trang nếu cần fixture có trường mới.
- Không đụng: `lib/checks/**`, `lib/rules/**`, schema/migration DB, `app/api/**`, worker, `unknown-odoo-values-banner.tsx` (phase 10 ở đây thêm sau khi 04 xong). Thêm: `components/features/dashboard/data-age-bar.tsx:23` "File luật sửa lần cuối" → "Quy tắc đổi lần cuối" (quy tắc nay trong CSDL; giá trị vẫn từ `DataStatus` dòng "Quy tắc (CSDL)"), `season-panel.tsx` (06).
- i18n (plan i18n `261201-1739`): thêm `messages/{vi,en}/{dashboard}.json` (§8 page-phase-procedure, commit riêng); ~~blockedBy i18n 02~~ — **người dùng 01/12: làm phase 04 trước i18n 02**; chữ dashboard giữ nguyên tiếng Việt, bước trích chữ §8 cho dashboard dời sang plan i18n (làm cùng/sau i18n 02).

## Implementation Steps
1. Bước 1 quy trình chung. Kiểm `tests/parity` có so `views.dashboard` với Python không: có → trường mới phải nằm ngoài phần so (hoặc parity so theo khoá), ghi vào báo cáo.
2. **RED trước (implementer):** `dashboard-health.test.ts` trên DB test → chạy đỏ → viết `dashboard-health.ts` + nối `dashboard.ts` + `types.ts` → xanh. Đối chiếu golden: 1400/29/141/11, reviews 144/84/43.
3. `/evon:ui-ux dựng lại theo gu skill: http://127.0.0.1:3000/` + khối nhắc của lệnh mẫu + "Theo DESIGN.md (Mint sương, chuyển động hướng B) và mẫu visuals/mint-dashboard-suggestion.html tab Mint sương". Cổng `ok`/`bỏ N`.
4. Dựng; probe `--sweep` + `--stress` ≤3 vòng; thêm probe với `--wait 1500` để đo sau khi animation dừng. Kiểm tay `prefers-reduced-motion` (DevTools) và Tab qua các ô nhiệt.
5. Kiểm chứng đủ (mục Success), commit tách: `feat(views): dashboard health buckets and review counts`, `feat(ui): rebuild the dashboard (direction B)`. `DESIGN.md` Màn đã dựng; báo Vi.

## Todo List
- [ ] Kiểm parity có so dashboard không
- [ ] Test read model đỏ → xanh (golden khớp)
- [ ] Cổng skill + dựng theo mẫu B
- [ ] Probe sạch light/stress, reduced-motion
- [ ] `npm test` đủ + E2E + axe; commit; `DESIGN.md`; log Vi

## Success Criteria
`npm test` đủ (gồm parity, không đổi kỳ vọng cũ) + typecheck + lint + build exit 0; `dashboard-health.test.ts` xanh và trên golden ra 1400/29/141/11 + 144/84/43; `dashboard.spec`, `done-reopen.spec`, `accessibility.spec` xanh; probe `/` 0 mã `P`; reduced-motion không còn animation; `package.json` không đổi; `git diff --name-only` không chạm `lib/checks lib/rules app/api worker lib/db`.

## Scope Contract
- **Changed**: hợp đồng read model `Dashboard` (thêm 2 trường), module truy vấn mới, markup + chuyển động dashboard.
- **Impacted**: `/collections` dùng chung `views.dashboard` (trường mới bỏ qua được), test render trang, parity nếu so dashboard, 2 spec E2E, axe `/`.
- **Will verify**: unit read model trên DB test (lớp thấp nhất chứng minh đếm đúng), `npm test` đủ vì đổi hợp đồng (an toàn bắt buộc), E2E + axe, probe.
- **Deliberately skipped**: không — đổi hợp đồng nên chạy đủ.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Parity so `views.dashboard` nguyên khối → đỏ vì trường mới | M | M | Bước 1 kiểm trước; trường mới tách khỏi phần so, không sửa kỳ vọng Python |
| Đếm nhóm sai khi một sản phẩm có nhiều mục | M | H | Test chồng nhau; tổng = `audited`; khớp số golden |
| Animation làm chậm/giật trên máy Vi | L | M | Chỉ transform/opacity; tắt khi reduced-motion; đo trên build production |
| Số đếm đọc lặp bởi trình đọc màn hình | M | M | Số chạy `aria-hidden`, giá trị cuối trong text ẩn |
| Giẫm `page.tsx` với 07 kia | M | L | Một dòng, rebase |

## Rollback
`git revert` hai commit (UI trước, read model sau); trường mới là thêm, bỏ không ảnh hưởng chỗ khác.

## Security Considerations
Chỉ đọc; truy vấn tham số hoá qua drizzle/better-sqlite3; không route mới; form/handler giữ nguyên; link ngoài giữ `rel`.

## Next Steps
Phase 11 soi luồng bắt đầu từ màn này; nếu Vi thích chuyển động, cân nhắc mở rộng sang màn khác bằng một quyết định mới (không tự làm).
