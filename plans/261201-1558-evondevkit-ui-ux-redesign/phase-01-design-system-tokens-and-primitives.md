# Phase 01 — Design system theo D9: token, bảy nguyên tố, trang `/design-system`, cổng duyệt

## Context Links
- Skill: `references/system.md` (D1, D9, D10), `references/{brand-tokens.md,tokens.css,budgets.md,rules-color.md,tailwind-v4-traps.md,styles.md (P13)}`
- App: `../design-system/pdp-audit/{tokens.css,color-tokens.md}` (nguồn), `styles/tokens.css` (bản chép byte), `app/globals.css`, `components/ui/*`, `lib/ui/status-meta.ts`, `tests/unit/ui/{no-raw-hex,status-contrast,compiled-css}.test.ts`, `tests/unit/ui/token-parser.ts`
- `DESIGN.md` (phase 00)

## Overview
P2 · pending · 14h. Lối "design system trước" của skill: token của skill **nguyên bộ, kể cả màu nhấn** (không giữ đỏ lovepop), bảy nguyên tố D1 viết lại **trên component sẵn có**, một trang `/design-system` xem được cả light, rồi logo mới theo lối làm logo của skill. Hai cổng: người dùng duyệt trang (`ok` hoặc đổi màu nhấn/font/bo góc ở token) và chọn một trong ba hướng logo. Sau cổng, mọi màn đổi màu/dáng theo token mới (chấp nhận: app trông nửa mới nửa cũ tới phase 03).

## Key Insights
- D9 bước 1: dự án đã có shadcn-style → **xếp lại cái đang có**, giữ tên token shadcn (`--background`, `--primary`, `--muted`…), trỏ giá trị về token skill; chữ phụ viết `text-muted-foreground` (vì `--muted` của shadcn là nền). Không dựng bộ thứ hai.
- D9 bước 3: chép `tokens.css` của skill, màu nhấn lấy theo khuyên dùng của skill (`brand-tokens.md`, màu nhấn theo ngành), không mang giá trị nào của bảng màu lovepop sang; không đẻ thang mới. Ở đây chép vào **nguồn** `../design-system/pdp-audit/tokens.css` rồi chép byte sang `styles/tokens.css` (quy trình hiện có, ghi trong `docs/design-system.md`).
- Giữ token `--status-{pass,fail,manual,noref,skipped,pending}-{fg,bg}` (test tương phản đọc chúng; giá trị đổi theo bảng trạng thái của skill, `rules-color.md`). **Bỏ dark mode** (app chỉ có chế độ sáng (người dùng chốt 01/12)): xoá khối `@media (prefers-color-scheme: dark)` và `:root[data-theme="dark"]` ở token nguồn, đặt `color-scheme: light` trên `:root` để control native không đổi theo máy; không thêm `@custom-variant dark`, xoá mọi class `dark:` còn sót.
- Màu nhấn: bỏ đỏ lovepop (người dùng chốt "không giữ lại gì"), nên hết xung đột đỏ nhấn / nút xoá / FAIL. Nút nguy hiểm theo `I4` của skill, FAIL theo `--status-fail-*`, luôn icon + nhãn.
- Logo: làm lại theo `references/components/logo.md` (trang chọn ba hướng đặt trong sidebar, tab trình duyệt). Thay `app/icon.svg` và dấu logo ở sidebar; chữ "PDP Audit" giữ (tên sản phẩm, không phải theme).
- Font: bỏ Montserrat/Fira theo gu skill; bộ mặt P13 quyết định font (Inter / Be Vietnam Pro / IBM Plex Sans, đều có subset `vietnamese`). Dự kiến skill khuyên **Clean** hoặc **Paper** (người làm việc với bảng dài cả ngày) — chốt ở cổng. Giữ font số đơn cách cho SKU/giá (`.num`, `code`) nếu skill không có — ghi vào `DESIGN.md`.
- Bẫy Tailwind v4 phải soi khi đổi `globals.css`: W1 (theme mặc định vào `:root`), W3 (biến cũ trùng namespace), W5 (radius trên thang), W4 (viền `currentColor`). `compiled-css.test.ts` canh thứ tự layer.

## Requirements
- Token mới chỉ cho light; `status-contrast` xanh: chữ 4.5:1, phi chữ 3:1. Test bỏ hai chế độ tối (không còn tồn tại) — đó là thu hẹp phạm vi, **không hạ ngưỡng**; thêm kiểm token nguồn không còn khối tối. Được đổi giá trị/tên cặp kỳ vọng.
- `no-raw-hex` xanh: mã màu chỉ ở `tokens.css`; class skill kiểu `text-white`, `bg-[#…]` đổi sang token (`--primary-foreground`…).
- Bảy nguyên tố D1 (nút 4 dạng, badge trạng thái, ô nhập, card, dòng danh sách, modal, trạng thái rỗng) + select, checkbox, skeleton đang có; giữ API (props, `variant` hiện dùng), hành vi a11y (vùng bấm, focus, `aria-*`), select/checkbox native trừ khi skill bắt thay (`choice-controls.md`) — thay thì giữ nguyên props + keyboard.
- Trang `/design-system` là **trang tạm** chỉ dùng để duyệt trong lúc làm (người dùng 01/12: không giao cho Vi, không vào menu); phase 11 xoá. Theo D9 bước 5: màu (mã, cột tương phản chỉ nhãn cặp trượt), chữ tiếng Việt có dấu, khoảng cách/bo góc/viền/bóng, từng component mỗi trạng thái một ví dụ tĩnh (ví dụ ép trạng thái bọc `inert data-demo-state`), không có nút đổi theme (chỉ chế độ sáng).

## Architecture
`../design-system/pdp-audit/tokens.css` → chép byte → `styles/tokens.css` (biến `--color-*`, `--status-*`; không khối tối) → `app/globals.css` (alias shadcn + `@theme inline`, font) → utility Tailwind → `components/ui/*` → phase 02/03/trang. Trang `/design-system` là Server Component tĩnh, ráp đúng component thật (không vẽ lại).

## Related Code Files
- Sửa: `../design-system/pdp-audit/{tokens.css,color-tokens.md}`, `styles/tokens.css`, `app/globals.css`, `app/layout.tsx` (chỉ khai báo `next/font`), `components/ui/{button,input,select,checkbox,skeleton,empty-state,dialog}.tsx`, `tests/unit/ui/{status-contrast,compiled-css,no-raw-hex}.test.ts` + `token-parser.ts` (chỉ khi tên/cấu trúc token đổi), `lib/ui/status-meta.ts` (chỉ tên token tone nếu đổi).
- Tạo: `app/(pages)/design-system/page.tsx`, `components/features/design-system/{color-swatches,type-scale,primitive-states,…}.tsx` (mỗi file < 200 dòng).
- Không đụng: `components/shell/**` (phase 02), `components/ui/{drawer,toast}.tsx` (02), mọi trang.

## Implementation Steps
1. Lệnh: `/evon:ui-ux dựng design system trước cho app này (đã có shadcn-style ở components/ui, token ở styles/tokens.css chép từ ../design-system/pdp-audit/tokens.css). Theo DESIGN.md: bỏ hết style cũ, không giữ màu nhấn hay font cũ, chọn màu nhấn theo khuyên dùng của skill. Giữ tên token shadcn và token --status-*, chỉ chế độ sáng: bỏ hết khối tối và data-theme dark. Viết lại bảy nguyên tố trên component sẵn có, không đổi props. Trang /design-system tại http://127.0.0.1:3000/design-system.`
2. Skill: audit → brief một khối (bộ mặt P13 khuyên dùng, font, chỉ sáng hay có tối → **chỉ sáng**) → token → component → trang → probe `--sweep` tới khi `P` trống (≤3 vòng).
3. Kiểm: `npm run typecheck && npm run lint && npm test` (đủ: token chạm mọi màn); `T=bui; npm run ${T}ld` (font qua `next/font` cần mạng lúc build).
4. **Cổng**: gửi link `/design-system` (light) + ảnh. Người dùng `ok` hoặc đổi ở token → lặp 2–3.
5. Sau `ok`: skill ghi `DESIGN.md` (bộ mặt, font, màu nhấn, chỉ chế độ sáng); cập nhật `color-tokens.md` (nguồn từng màu, cặp đã chỉnh vì tương phản).
6. Commit `feat(ui): evon design system tokens, primitives and /design-system page` (tách commit token và commit component nếu diff lớn).
7. Logo: `/evon:ui-ux làm logo cho PDP Audit (công cụ nội bộ soát trang sản phẩm), theo token vừa duyệt`. **Cổng 2**: người dùng chọn một hướng. Thay `app/icon.svg` + dấu logo trong sidebar (chỉ file icon; sửa `nav-sidebar.tsx` để ở phase 02). Commit `feat(ui): new PDP Audit logo`.

## Todo List
- [x] Token nguồn + bản chép byte + `globals.css` (Mint sương)
- [x] Bảy nguyên tố trên `components/ui/*`
- [x] Trang `/design-system`
- [x] Test token xanh (không hạ ngưỡng) — npm test 4248 pass
- [x] Cổng duyệt `ok` (người dùng, 01/12, bản Mint sương)
- [x] `DESIGN.md` + `color-tokens.md`
- [x] Logo (01/12): người dùng chọn dùng logo Lovepop thay cho làm logo mới; favicon `app/icon.png` + `public/brand/lovepop-mark.png` (dấu tim lovepop.com, đỏ gốc); test `favicon-lovepop-mark.test.ts` ghim sha256; bỏ `app/icon.svg`

## Success Criteria
`cmp ../design-system/pdp-audit/tokens.css styles/tokens.css` = giống; `npm test` + typecheck + lint + build exit 0; probe `/design-system` 0 mã `P` light; người dùng trả lời `ok`; `DESIGN.md` có bộ mặt + font + màu nhấn; các file của plan này (`git status` + commit của plan) không chạm `lib/checks lib/rules lib/views app/api worker` (commit của plan quy tắc nằm giữa tag và HEAD nên không so cả dải).

## Scope Contract
- **Changed**: token, alias Tailwind, font, 7 component `components/ui`, trang mới.
- **Impacted**: mọi màn (màu/dáng), test token, test component (`tests/unit/ui/*`), test render trang (`tests/unit/pages/*`), E2E (tên truy cập không đổi).
- **Will verify**: `npm test` đủ (gồm ui + pages + parity), build, probe `/design-system`, E2E `accessibility.spec.ts` (axe thật trên 3 trang nặng).
- **Deliberately skipped**: probe từng trang cũ (đợi phase trang; trạng thái giữa chừng có chủ ý).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Vi không nhận ra app khi mất hết màu/logo lovepop | M | L | Báo Vi trước khi giao, kèm ảnh trước/sau; tên "PDP Audit" và vị trí menu giữ nguyên |
| Máy Vi để chế độ tối mà app vẫn sáng | L | L | Có chủ đích; `color-scheme: light` giữ control native sáng; ghi `DESIGN.md` |
| Đổi tên token làm hỏng class ở màn cũ | M | M | Giữ tên shadcn; grep class token cũ trước khi xoá; `no-raw-hex` + typecheck |
| W3: biến trùng namespace Tailwind → utility hỏng câm | M | M | `compiled-css.test.ts` + kiểm class mẫu trên trang duyệt |
| Vi thấy app nửa mới nửa cũ | H | L | Không giao Vi tới hết phase 03 (giữ bản trước ở máy Vi) |

## Rollback
`git revert` commit phase; khôi phục nguồn: `git show ui-before-evon:styles/tokens.css > ../design-system/pdp-audit/tokens.css`.

## Security Considerations
Không có dữ liệu; trang tĩnh, không gọi API. Guard Host vẫn áp (route mới đi qua `proxy.ts`).

## Next Steps
Phase 02 (khung app). Mở khoá (cùng 02) phase 07 của plan quy tắc.
