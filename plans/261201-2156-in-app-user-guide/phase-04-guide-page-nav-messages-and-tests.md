# Phase 04 — Trang `/guide` + mục nav + messages vi/en + E2E/axe + guard mô tả trang

## Context Links
- Nội dung: `guide-content-draft-vi.md` (phase 02, đã duyệt)
- Quy trình skill: [page-phase-procedure.md](../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md) §1–§5, §8, §9 · `DESIGN.md` (Mint sương, chỉ sáng)
- i18n: [phase-01](../261201-1739-i18n-vietnamese-english/phase-01-next-intl-foundation-and-message-catalogs.md) (namespace, `index.ts`, test khớp khoá), [phase-02](../261201-1739-i18n-vietnamese-english/phase-02-shell-shared-components-and-language-switch.md) (`NavItem.key`, `common.status.*`), `docs/i18n.md`
- App: `lib/ui/nav-items.ts`, `components/shell/{page-header,nav-sidebar}.tsx`, `components/ui/{button,empty-state}.tsx`, `tests/e2e/{accessibility.spec.ts,support/e2e-test.ts}`

## Overview
P2 · completed 02/12 · 7h · chờ phase 02 (duyệt) + i18n 01 + i18n 02; **trước UI 11**. Dựng `/guide` ở main session qua cổng skill `evon:ui-ux` (tương tác `ok`/`bỏ N`), chữ qua next-intl ngay từ đầu, thêm mục "Hướng dẫn" vào sidebar, test.

## Key Insights
- Trang tĩnh, server component, không đọc DB/API → không loader, không `force-dynamic`; chỉ `getTranslations('guide')`.
- `breadcrumbsForPath` lấy nhãn từ `NAV_ITEMS` → thêm mục nav là đủ cho breadcrumb, không sửa hàm.
- Nhãn trạng thái/review: dùng lại khoá `common.status.<CheckStatus>` / `common.review.<ReviewStatus>` (i18n 02) + icon/tone từ `STATUS_META`/`REVIEW_META` qua `StatusBadge`/`ReviewBadge` có sẵn → bảng nhãn trông y như trong app, không lặp chữ.
- Link nội bộ khai báo ở một hằng có kiểu (`GUIDE_STEPS`, `GUIDE_SCREENS`: id + href) trong `guide-sections.ts`; chữ theo id trong `guide.json`. E2E đi theo link **đã render** chứ không theo hằng → không có export chỉ để test.
- Route có tham số (`/collections/[handle]`…) trong bản đồ màn: không link (không có handle chung), chỉ mô tả "mở từ …".
- `/rules` trang con: chỉ link route có thật lúc dựng (`ls app/(pages)/rules`); UI 11 soát lại.

## Requirements
- Chức năng: `/guide` có h1 "Hướng dẫn", mô tả trang theo §9, mục lục neo (4 mục), (a)–(d) như nháp; mỗi bước luồng có một nút/link tới trang; mục "Hướng dẫn" ở cuối nhóm nav (icon `BookOpen`). vi mặc định, en đủ khoá.
- Phi chức năng: mỗi file < 200 dòng, kebab-case; heading đúng thứ bậc (h1 → h2 mục → h3 bước); danh sách có thứ tự là `<ol>`; link nhận diện được không chỉ bằng màu; axe 0 serious/critical; đọc tốt 375–1920.

## Architecture
```
app/(pages)/guide/page.tsx (server) — generateMetadata(t('metadata.title')), PageHeader(title, description)
  ├─ GuideTableOfContents     neo #workflow #screens #glossary #troubleshooting
  ├─ GuideWorkflowSteps       <ol> bước 0–5 + luồng phụ; mỗi bước: h3, 1–2 câu, Link kiểu nút → href
  ├─ GuideScreenMap           <dl>/bảng: màn · để làm gì · khi nào vào (link nếu route không tham số)
  ├─ GuideGlossary            StatusBadge/ReviewBadge + câu giải thích; Done; độ mới dữ liệu
  └─ GuideTroubleshooting     thấy gì → làm gì (+ link tới trang xử lý)
components/features/guide/guide-sections.ts  GUIDE_STEPS, GUIDE_SIDE_FLOWS, GUIDE_SCREENS, GUIDE_PROBLEMS (id, href?)
messages/{vi,en}/guide.json  metadata, pageHeader, toc, workflow.*, screens.*, glossary.*, problems.*
```

## Related Code Files
- Tạo: `app/(pages)/guide/page.tsx`; `components/features/guide/{guide-sections.ts,guide-table-of-contents.tsx,guide-workflow-steps.tsx,guide-screen-map.tsx,guide-glossary.tsx,guide-troubleshooting.tsx}`; `messages/{vi,en}/guide.json` (nếu i18n 01 chưa tạo sẵn); `tests/e2e/guide.spec.ts`; `tests/unit/ui/page-header-description-guard.test.ts`.
- Sửa (một chỗ mỗi file): `lib/ui/nav-items.ts` (+1 mục `{ href: '/guide', key: 'guide', icon: BookOpen }`), `messages/{vi,en}/shell.json` (+`nav.guide`: "Hướng dẫn" / "Guide"), `messages/{vi,en}/index.ts` (+`guide` chỉ khi i18n 01 không tạo sẵn), `tests/e2e/accessibility.spec.ts` (+1 mục `/guide`), `docs/i18n.md` (+1 dòng bảng namespace: `guide` → plan 261201-2156), `DESIGN.md` (skill ghi "Màn đã dựng").
- Sở hữu: plan UI sở hữu `nav-items.ts` (UI 02, đã commit) và i18n 02 sở hữu `shell.json` — phase này chạy sau cả hai, sửa đúng một mục, trước UI 11 (UI 11 sửa `accessibility.spec.ts` sau, rebase). Không đụng `components/{shell,ui,status}/**`, `lib/{checks,rules,views,db,scan,season,sources,jobs}/**`, `app/api/**`, `worker/**`.

## Implementation Steps
1. Cổng: `git log --oneline -- i18n messages lib/ui/nav-items.ts` có i18n 01 + 02; nháp phase 02 ghi "Duyệt". Soát lại tên nút/trang trong nháp với giao diện hiện tại (UI 05–10 có thể đã dựng lại).
2. `guide.json` vi từ nháp (bỏ cột đối chiếu); en dịch tương đương, cùng giọng đơn giản. Khoá camelCase theo ý nghĩa; câu có số dùng ICU.
3. `guide-sections.ts` + 5 component + `page.tsx` (bản chạy được, chưa trau dáng); mục nav + `nav.guide`.
4. §1 quy trình: dev server dữ liệu dev; chạy skill: `/evon:ui-ux dựng trang mới theo gu skill: http://127.0.0.1:3000/guide` + ràng buộc §2 (chỉ sửa file của phase này, dùng component dùng chung, chỉ sáng). Cổng `ok`/`bỏ N` với người dùng; probe `--sweep` tới khi `P` trống (≤ 3 vòng).
5. `guide.spec.ts`: (1) mở `/guide` → h1 "Hướng dẫn", 4 vùng/heading mục; (2) mục nav "Hướng dẫn" dẫn tới `/guide`, có `aria-current`; (3) mọi `a[href^="/"]` trong `main` → `page.request.get(href)` trạng thái < 400 (bỏ neo `#`); (4) mỗi bước luồng có đúng một link; (5) cookie `NEXT_LOCALE=en` → h1 "Guide", không chữ Việt trong `main` (regex dấu tiếng Việt).
6. `accessibility.spec.ts`: thêm `{ path: '/guide', ready: h1 hiện }`.
7. `page-header-description-guard.test.ts` (quyết định: làm, rẻ): quét `app/(pages)/**/page.tsx` (trừ `design-system`, trang chỉ `redirect`), mỗi file có ≥ 1 `<PageHeader` kèm `description=`; nhánh lỗi `<PageHeader title={…} />` được phép. Thêm vào glob `vitest.required.ts` nếu `tests/unit/ui/**` chưa nằm trong đó.
8. `npm run i18n:scan -- app/(pages)/guide components/features/guide` 0 dòng; `docs/i18n.md` +1 dòng.
9. Kiểm (Success) → hai commit, tác giả `Hoàng Vi <tranhoangvi7401@gmail.com>`, không nhắc AI: `feat(guide): in-app user guide page and nav entry`, `test(guide): guide links, axe and page description guard`.

## Todo List
- [x] Cổng i18n 01/02 + nháp duyệt; soát tên nút
- [x] `guide.json` vi + en
- [x] 5 component + sections + page; nav + `nav.guide`
- [x] Cổng skill + probe
- [x] `guide.spec.ts`, axe, guard test
- [x] `i18n:scan`, `docs/i18n.md`; kiểm; commit

## Success Criteria
`npm run typecheck && npm run lint && npm test` mã 0 (test khớp khoá gồm `guide`, guard xanh); `T=bui; npm run ${T}ld` mã 0, `/guide` là trang tĩnh trong output build; `E2E_PYTHON_DB=<snapshot> npx playwright test tests/e2e/guide.spec.ts tests/e2e/accessibility.spec.ts tests/e2e/dashboard.spec.ts` mã 0 (dashboard vì sidebar đổi); probe `P` trống; người dùng `ok` ở cổng; mọi file mới < 200 dòng.

## Scope Contract
- **Changed**: route mới `/guide`, 6 file feature mới, namespace `guide`, một mục nav + một khoá `shell`, một mục axe, hai test mới.
- **Impacted**: sidebar + breadcrumb mọi trang (`NAV_ITEMS`); test `tests/unit/ui/nav-and-time*`/`app-shell*` đếm mục nav (nếu có); test khớp khoá; build.
- **Will verify**: `npm test` đủ (nav dùng chung — fail open); E2E guide + axe + dashboard (sidebar thật); build.
- **Deliberately skipped**: parity Python, spec E2E nghiệp vụ khác (không chạm route/handler; sidebar đã phủ qua dashboard.spec) — `git diff --name-only -- lib/checks lib/rules lib/views lib/db app/api worker` rỗng.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Test hiện có đếm cứng 9 mục nav | M | L | Chạy `tests/unit/ui` trước; sửa số kỳ vọng là thay đổi hợp lệ, ghi trong commit |
| Hướng dẫn lệch giao diện sau khi UI trang dựng lại | M | M | §9 bước 6 bắt phase trang sửa `guide.json`; UI 11 soát `/guide` |
| Link tới route chưa có (`/rules` con) | M | L | Chỉ link route có thật; E2E kiểm < 400 |
| Bản en lệch giọng / sót | L | L | Test khớp khoá + i18n 04 soát bản Anh |
| Trang dài khó đọc trên 375px | M | L | Mục lục neo; probe 375 |

## Rollback
`git revert` hai commit → mất trang, mục nav, namespace, test; không ảnh hưởng trang khác.

## Security Considerations
Trang tĩnh, không nhận input, không đọc dữ liệu; chữ dịch hiển thị như text (không `dangerouslySetInnerHTML`; nhấn mạnh dùng `t.rich` với thẻ khai báo).

## Next Steps
Phase 05; UI 11 đưa `/guide` vào soi luồng, V6, axe toàn bộ.

## Câu hỏi mở
1. Vị trí mục "Hướng dẫn" trong sidebar: cuối danh sách (đề xuất) hay đầu sau Dashboard?
2. Dashboard có nên thêm một link nhỏ "Mới dùng? Xem Hướng dẫn" khi chưa có dữ liệu Odoo? (Đề xuất: không lúc này — YAGNI; §9 đã chỉ bước tiếp.)
3. Phần `/rules` trang con: nếu UI 10 chưa xong khi làm phase này, chấp nhận mục `/rules` chung rồi bổ sung ở UI 11?

## Ghi chú từ phase 02 (02/12)
- Nhãn nav lấy từ `shell.sections.<key>`, không phải `nav.*` → thêm `shell.sections.guide` ("Hướng dẫn" / "Guide") và `'guide'` vào kiểu `NavKey`.
- `/collections/[handle]` không có `description` dưới tiêu đề → guard mô tả trang phải miễn trang chi tiết (hoặc chốt khác ở phase 02 Q10).
- Số dòng trong cột đối chiếu của nháp có thể lệch (phiên khác sửa song song) → soát lại trước khi nhập.

## Tiến độ 02/12
- **Xong:** `messages/{vi,en}/guide.json` từ nháp đã duyệt (commit `4217c14`). Khoá: `title`, `description`, `toc.*`, `workflow.{step0..step5,step1b,step2b,step3b,step4b,sideTitle,side.*}`, `screens.*`, `glossary.{status.*,review.*}` (chỉ phần giải thích — tên nhãn lấy `common.status.*`/`common.review.*`), `glossary.*` khác, `problems.{seen,action,<id>.{seen,action}}`. Chữ đậm = thẻ `<b>` → render bằng `t.rich(..., { b: (c) => <strong>{c}</strong> })`.
- **Còn:** trang + component + nav (`shell.sections.guide`, `NavKey`), guard test, E2E, axe, `docs/i18n.md`, `DESIGN.md` — chạy ở phiên mở trong `pdp-audit-web` (skill `ui-ux`), **sau khi UI 11 commit** (UI 11 đang sửa `accessibility.spec.ts`, `DESIGN.md`, `nav-sidebar.tsx`).

## Kết quả 02/12
Commit `9da2ca0` (Panel có id: scroll-mt-20), `23eb1f4` (Collections trống lần đầu → Nguồn dữ liệu), `8832340` (trang /guide + nav), `4d26522` (E2E guide, axe, guard mô tả trang). Đổi so với spec: bỏ step0 và mọi nhắc .bat (người dùng 02/12); "/guide tĩnh" thay bằng "không loader, không force-dynamic" (layout đọc cookie nên mọi trang là ƒ). Để sau: dòng phạm vi /collections vẫn chỉ "Làm mới catalog ở Dashboard", ô trống chỉ Nguồn dữ liệu. Tiếp theo (người dùng 02/12): trang con chi tiết /guide/<màn> — phase mới.
