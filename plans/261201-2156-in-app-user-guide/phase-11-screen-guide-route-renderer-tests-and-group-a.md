# Phase 11 — Route `/guide/[screen]`, bộ dựng trang con, test chống lệch + nhập nhóm A

## Context Links
- Khung: [phase-06](phase-06-screen-guide-structure-and-draft-template.md) · nội dung: `guide-screens-draft-a-collections-and-products.md` (phase 07, đã duyệt)
- Quy trình skill: [page-phase-procedure.md](../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md) §1–§5, §8, §9 · `DESIGN.md` (Mint sương, chỉ sáng)
- App: `app/(pages)/guide/page.tsx`, `components/features/guide/{guide-sections.ts,guide-screen-map.tsx,guide-target-link.tsx}`, `components/features/shared/panel.tsx`, `components/shell/page-header.tsx` (`crumbs`), `components/status/{status-badge,review-badge}.tsx`, `docs/i18n.md`, `i18n/next-intl-app-config.d.ts`, `tests/e2e/{guide.spec.ts,accessibility.spec.ts}`

## Overview
P2 · pending · 7h · chờ 06 (chốt) + 07 (nhóm A duyệt). Dựng khung dùng chung cho cả 12 trang con và nhập 3 trang con nhóm A; nhóm B–D nhập ở phase 12 không cần sửa khung. Chạy ở phiên mở trong `pdp-audit-web` (cổng `/evon:ui-ux`).

## Key Insights
- **Một route động** `app/(pages)/guide/[screen]/page.tsx`: tra slug trong sổ đăng ký, không có → `notFound()`; không loader, không DB, không `force-dynamic` (layout đọc cookie nên trang vẫn là ƒ — như `/guide`).
- **Cấu trúc ở TS, chữ ở messages** (giống `guide-sections.ts`): mỗi trang con một file `components/features/guide/screens/<slug>-guide-screen.ts` khai báo các mục theo thứ tự phase 06; mỗi dòng `{ id, label?: UiLabel, to?: GuideTarget }`, `UiLabel = { key: <khoá UI có kiểu>, values? }`. Tên nút/cột render bằng `t(label.key)` của namespace gốc → đổi tên UI tự theo, xoá khoá thì `typecheck` đỏ. Chữ giải thích ở `guideScreen<Slug>.<mục>.<id>`.
- **Messages**: 12 file phẳng `messages/{vi,en}/guide-screen-<slug>.json` (namespace `guideScreen<Slug>`, đúng quy ước "một file một namespace", test khớp khoá không đổi). Tiêu đề mục chung ("Màn này để làm gì"…) + "Hướng dẫn: {screen}" ở `guide.screenPage.*`.
- `breadcrumbsForPath` không biết slug → trang con truyền `crumbs` [Dashboard › Hướng dẫn › <màn>].
- Bảng giải thích là danh sách định nghĩa (`<dl>`), không bảng dữ liệu → không dùng `data-table`; mỗi mục h2 là một `Panel` có `id` (neo, `scroll-mt-20` đã có).
- `/guide` đổi tối thiểu: tên màn trong bản đồ màn trỏ trang con; route không tham số giữ thêm một link "Mở màn" (theo câu hỏi 4).

## Requirements
- Chức năng: `/guide/<slug>` có h1 "Hướng dẫn: <tên màn>", mô tả 1 câu, mục lục neo theo các h2 có mặt, mục 1–6 theo phase 06, "Xem thêm" (về `/guide`, trang con kề trong luồng, màn thật nếu route không tham số). vi mặc định, en đủ khoá.
- Phi chức năng: file < 200 dòng, kebab-case; heading h1 → h2 → h3; `<dl>` cho cặp tên–giải thích; link nhận diện không chỉ bằng màu; axe 0 serious/critical; 375–1920; chỉ sáng; không `dangerouslySetInnerHTML` (`t.rich` với thẻ `<b>`).

## Architecture
```
app/(pages)/guide/[screen]/page.tsx   params.screen → GUIDE_SCREEN_PAGES[slug] | notFound(); generateMetadata
components/features/guide/
  guide-screen-pages.ts              sổ đăng ký: slug → { spec, namespace, mapIds, routes[] } (12 slug, kiểu GuideScreenSlug)
  guide-screen-spec-types.ts         kiểu GuideScreenSpec / GuideItem / UiLabel (khoá có kiểu)
  screens/<slug>-guide-screen.ts     một file một trang con (nhóm A ở phase này)
  guide-screen-page-body.tsx         mục lục + các Panel theo thứ tự phase 06
  guide-screen-item-list.tsx         <dl>: tên (t(label.key) / <b>) + giải thích (t.rich) + link
  guide-screen-related-links.tsx     "Xem thêm"
messages/{vi,en}/guide-screen-<slug>.json   + 1 dòng mỗi index.ts; guide.json + screenPage.*
guide-sections.ts                    GUIDE_SCREENS thêm guidePage: GuideScreenSlug (+ anchor cho 4 mục Quy tắc)
```
Luồng dữ liệu: URL slug → sổ đăng ký → spec (cấu trúc) + namespace (chữ) → server render → HTML tĩnh theo cookie ngôn ngữ.

## Related Code Files
- Tạo: route trên; 6 file khung + 3 file `screens/{collections,collection-detail,product-detail}-guide-screen.ts`; `messages/{vi,en}/guide-screen-{collections,collection-detail,product-detail}.json`; `tests/e2e/guide-screens.spec.ts`; `tests/unit/ui/guide-screens-coverage.test.ts`; `tests/unit/ui/guide-bold-names-match-ui.test.ts`.
- Sửa: `components/features/guide/{guide-sections.ts,guide-screen-map.tsx}` (+ `guide-workflow-steps.tsx` nếu câu hỏi 4 chọn có link), `messages/{vi,en}/guide.json` (`screenPage.*`, `openScreen`), `messages/{vi,en}/index.ts` (+3 dòng), `tests/e2e/guide.spec.ts` (kỳ vọng link nếu đổi), `tests/e2e/accessibility.spec.ts` (+3 mục), `docs/i18n.md` (+1 dòng bảng: `guide-screen-*` → `/guide/<màn>`), `DESIGN.md` (skill ghi "Màn đã dựng"), `../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md` (§9 bước 6 mở rộng: khối/cột/nút/ngưỡng/trạng thái → `guide-screen-<slug>.json`).
- Không đụng: `components/{shell,ui,status,data-table}/**`, trang thật, `lib/**`, `app/api/**`, `worker/**`.

## Implementation Steps
1. Cổng: nháp nhóm A ghi "Duyệt"; soát lại số dòng/khoá UI trong nháp với `main` hiện tại.
2. Kiểu + sổ đăng ký (12 slug khai báo đủ; slug chưa nhập nhóm → `spec: null`, route trả `notFound()`, bản đồ màn chưa link) — để phase 12 chỉ điền.
3. JSON vi nhóm A từ nháp (bỏ cột đối chiếu, tên UI đứng đầu mục bỏ khỏi chữ vì render từ khoá); en dịch cùng giọng; ICU theo `docs/i18n.md`.
4. Bộ dựng + route + "Xem thêm"; `/guide` bản đồ màn trỏ trang con.
5. Test (đều trong `vitest.required.ts`):
   - `guide-screens-coverage`: mọi `app/(pages)/**/page.tsx` (trừ `guide/**`, chỉ-redirect) có slug trong `routes[]` của sổ đăng ký; mọi `GUIDE_SCREENS` có `guidePage`; slug có spec ⇒ có namespace vi/en và mọi `id` của spec có khoá; mọi khoá `<ns>.…columns.*` của namespace màn đã nhập được một `label.key` tham chiếu (danh sách miễn ghi lý do).
   - `guide-bold-names-match-ui`: mọi `<b>…</b>` trong `guide` + `guideScreen*` (vi) khớp một giá trị trong `messages/vi` ngoài các namespace guide (`{arg}` = `.+`). Chạy luôn cho `guide.json` hiện có.
6. E2E `guide-screens.spec.ts` (một spec, lặp theo link trang con **đọc từ `/guide` đã render**): mỗi trang con h1 bắt đầu "Hướng dẫn: ", có h2 "Màn này để làm gì", mọi link nội bộ < 400 và neo tồn tại, cookie `NEXT_LOCALE=en` → không chữ Việt trong `main`; `/guide/khong-co` → 404. `accessibility.spec.ts` +1 mục mỗi trang con đã nhập.
7. Cổng skill (§1–§3): `/evon:ui-ux dựng trang mới theo gu skill: http://127.0.0.1:3000/guide/collection-detail` — chỉ file phase này; `ok`/`bỏ N`; probe `--sweep` ≤ 3 vòng; sau đó soát nhanh 2 trang con còn lại (cùng bộ dựng).
8. `npm run i18n:scan -- app/(pages)/guide components/features/guide` 0 dòng; §9 bước 6 + `docs/i18n.md`.
9. Commit (tác giả theo git config cục bộ, conventional, không nhắc AI): `feat(guide): per-screen guide pages with collections and product screens`, `test(guide): per-screen guide coverage, UI name drift and axe`, `docs(guide): keep per-screen guide in sync with page phases`.

## Todo List
- [ ] Cổng nháp A + soát khoá
- [ ] Kiểu, sổ đăng ký 12 slug, bộ dựng, route
- [ ] JSON vi/en nhóm A; `/guide` trỏ trang con
- [ ] Test coverage + tên đậm; E2E + axe
- [ ] Cổng skill + probe; i18n:scan; docs; commit

## Success Criteria
`npm run typecheck && npm run lint && npm test` mã 0; `npm run build` mã 0; `E2E_PYTHON_DB=<snapshot> npx playwright test tests/e2e/guide.spec.ts tests/e2e/guide-screens.spec.ts tests/e2e/accessibility.spec.ts` mã 0; đổi thử tên một nút trong `collection-detail.json` (không commit) → trang con hiện tên mới, test tên đậm báo đúng chỗ nếu tên nằm giữa câu; xoá thử một cột trong `listing.json` → coverage/typecheck đỏ; người dùng `ok` ở cổng; file mới < 200 dòng.

## Scope Contract
- **Changed**: route mới, khung guide, 3+3 file messages mới, 1 dòng × 2 `index.ts`, bản đồ màn `/guide`, 2 test unit + 1 E2E mới, axe, chữ docs/plan.
- **Impacted**: `/guide` (link đổi → `guide.spec.ts`); test khớp khoá (namespace mới); typecheck (khoá có kiểu); build.
- **Will verify**: `npm test` đủ (index.ts dùng chung — fail open); E2E guide + guide-screens + axe; build.
- **Deliberately skipped**: E2E nghiệp vụ (không chạm trang thật/handler) — `git diff --name-only -- lib app/api worker 'app/(pages)' ':!app/(pages)/guide'` rỗng.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Khoá UI có kiểu xuyên namespace khó gõ kiểu với next-intl | M | M | Dùng translator gốc `getTranslations()` + kiểu khoá đầy đủ của next-intl; không được thì kiểu chuỗi + test coverage kiểm khoá tồn tại (ghi lý do) |
| Test tên đậm báo nhầm (tên ghép từ ICU) | M | L | Đối số ICU thành ký tự đại diện; danh sách miễn có lý do |
| `index.ts` giẫm với phiên khác | L | L | Sửa 1 dòng, rebase |
| 12 slug khai báo trước, 9 chưa có spec → link chết | L | M | Bản đồ màn chỉ link slug có spec; E2E đi theo link đã render |

## Rollback
`git revert` 3 commit → mất trang con, `/guide` về như phase 04; không ảnh hưởng trang khác.

## Security Considerations
Trang tĩnh, slug chỉ tra trong sổ đăng ký (không dựng đường dẫn file từ input); `notFound()` cho slug lạ; không HTML thô.

## Next Steps
Phase 12 nhập nhóm B–D; phase 13 (nếu người dùng chọn) link "Hướng dẫn màn này".

## Kết quả 02/12 (11 + 12 làm chung một lượt, chưa commit)
- Bốn nhóm đã duyệt 02/12; câu trả lời ghi `→ Đáp (02/12)` trong từng file nháp và đã áp vào dòng. Nhập cả 12 trang con một lượt (nhóm B–D giao cho 3 phiên con theo cùng khung), nên `/guide` link đủ 12 ngay.
- Khung: `app/(pages)/guide/[screen]/page.tsx` (12 static params, slug lạ → 404), `components/features/guide/guide-screen-{spec-types,pages,anchors,ui-label,item-list,sections,related-links,page-body}.{ts,tsx}`, `screens/*-guide-screen.ts` (rules tách 4 file phần). Tên nút/cột render bằng khoá UI có kiểu (`UiKey`); chữ ở 12 file `messages/{vi,en}/guide-screen-<slug>.json`; `guide.json` thêm `screenPage.*`, `openScreen`, câu sao lưu theo C4.
- Lệch so với file này: danh sách dòng là `<ul>` (dòng không tên không nằm được trong `<dl>`, như bảng nhãn của `/guide`); "Xem thêm" là `<dl>`. Test tên đậm nhận thêm phần cố định của câu có số ("Done mọi sản phẩm PASS"), tên có "…" và "A › B" để chạy được trên `guide.json` đã duyệt.
- Cổng skill (`/guide/collection-detail`, `/rules`, `/dashboard`, 375/768/1280/1920, sáng): người dùng `ok` dòng 1, 2, 3, 7; không làm 4, 5, 6, 8. Đã sửa: cột mục lục 13rem → 16rem + `text-pretty` (15rem vẫn ngắt "Con số và nhãn được tính thế nào" ở 1280, nên lên 16rem; chung với `/guide` qua `GUIDE_PAGE_COLUMNS`); "Xem thêm" chồng nhãn trên link dưới card 384px; tên dòng `text-heading`; bỏ vạch kẻ giữa dòng, cách bằng khoảng trống ở mọi danh sách của trang con và `/guide` (giữ hai vạch ngăn nhóm trong "Ý nghĩa nhãn"). Probe sau: còn 2 mã/trang, đều là skip link `sr-only` (loại, cố ý). Ảnh: `../261201-1558-evondevkit-ui-ux-redesign/visuals/after/guide-screens/{truoc,sau}/<slug>/`.
- Cổng: typecheck 0 · lint 0 · `npm test` 0 (267 file, 4.623 test) · `i18n:scan` file mới 0 · build 0 + E2E đầy đủ 0 (63 passed, bản chép đầy đủ ở scratchpad, đã xoá).
- Độ dài (âm tiết vi, chưa tính tên từ khoá): dashboard ~1.354 · collections ~900 · collection-detail ~2.020 · product-detail ~930 · season ~646 · season-detail ~671 · mismatches ~456 · image-check ~1.321 · reports ~673 · rules ~2.424 · sources ~1.436 · settings ~544.
- Sửa sau review + test (02/12, một lượt, vi + en; không đụng dòng 4, 5, 6, 8 của cổng skill):
  - [x] A1 mẫu `Hoa` → `{ key: 'rules.labels.productTypeGroup.floral' }` (en không còn chữ Việt).
  - [x] A2 test coverage chặn mẫu ICU có chữ (trừ danh sách trung tính: "…", Odoo, Catalog, tên dữ liệu, SKU, ngày); E2E giữ kiểm chữ có dấu, chữ không dấu do test unit bắt.
  - [x] A3 dòng "Quyết định" dùng mẫu trung tính theo ngôn ngữ (`rules.decision.originalRules` · `originalRulesFile`), không tên người.
  - [x] A4 kiểm cột theo từng trang (`columnSources` trong `guide-screen-pages.ts`: `season.panel` / `season.partA`; bỏ qua cột ghi theo trang) + bắt bảng mới chưa trang nào nhận.
  - [x] A5 `guideAnchorIds(spec)` thuần ở `guide-screen-anchors.ts`, test dùng lại.
  - [x] B: image-check `nAccuracyColors`, `colJudged`; collection-detail `sameJob` (cùng collection + cùng chế độ online/offline); dashboard `jobAttached` (cùng loại + cùng tham số), `allCollections` (chưa đọc trang chủ = mọi collection đã publish); reports `numSheets` + `stEmptyFile` (sheet tổng tính cả collection, chỉ số dòng đã xuất theo bộ lọc); rules `numCompare` (thêm "không xác định được tuổi SKU"); lịch 7 ngày ghi đúng theo từng màn (Season "đủ 7 ngày trở lên", Dashboard "quá 7 ngày (168 giờ)") + dòng 34 ở `ui-issues-found-while-drafting-screen-guides.md`. Nháp B, C, D, A cập nhật theo.
