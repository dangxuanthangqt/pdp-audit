# Phase 01 — Thành phần `Combobox` + hàm chuẩn hoá chuỗi tìm + demo + docs

## Context links
- Thiết kế: `pdp-audit-web/.claude/skills/ui-ux/references/components/choice-controls.md` § "Select" (dòng ~179–210), `.../layouts/overlay.md` (khung dropdown, `I18`, `I22`)
- `pdp-audit-web/docs/design-system.md` (dòng 48 Primitives; mục "Contracts"; ghi chú Toast/`keepModalOpenForToasts` dòng 65), `DESIGN.md`, `AGENTS.md` (ghi chú Next.js 16)
- Token: `styles/tokens.css` (`--item-hover`, `--border-focus`, `--ring-focus`), `app/globals.css`
- Mẫu: `components/ui/input.tsx` (`controlClasses`), `components/ui/select.tsx`, `components/ui/drawer.tsx`

## Overview
Ưu tiên P2 · completed (chưa commit) · 3h. Dựng `Combobox` theo mẫu shadcn (Radix Popover + cmdk) đúng skill, một hàm lọc thuần, test, ví dụ ở trang design-system, cập nhật docs. Chưa đụng trang nào.

## Requirements
- **API:** `value: string`, `onChange(value: string)`, `options: readonly {value: string; label: string}[]`, `placeholder`, `searchPlaceholder`, `emptyText`, `disabled`, `id`, `className`, và `aria-*` truyền thẳng xuống nút mở. `id` nằm trên nút → `<label htmlFor>` hiện có vẫn đặt tên (axe "label" sạch). Mục `''` ("Tất cả", "Chọn collection…") là một option bình thường do chỗ gọi đưa vào; `value=''` không khớp option nào thì hiện placeholder.
- **Lọc:** `lib/ui/search-normalize.ts` — `normalizeForSearch(s)`: `toLowerCase()` → `normalize('NFD')` → bỏ `\p{M}` → `đ→d`; `filterOptions(options, query)`: query rỗng trả nguyên mảng, còn lại giữ mục mà nhãn chuẩn hoá `includes` query chuẩn hoá (giữ thứ tự gốc). `Command` dùng `shouldFilter={false}`, danh sách là kết quả `filterOptions` (một nguồn, test được không cần DOM).
- **Phím:** nút mở `Enter`/`Space`/`ArrowDown` mở; focus vào ô tìm; gõ lọc ngay; mũi tên di chuyển (cmdk); `Enter` chọn + đóng; `Esc` đóng và focus về nút (Radix `onCloseAutoFocus` mặc định). Chọn xong cũng trả focus về nút.
- **Hình (skill):**
  - Nút: `role="combobox"`, `aria-expanded`, `aria-haspopup="listbox"`, `aria-controls`; lớp `controlClasses` nhưng đổi `focus:` → `focus-visible:` (dùng `cn` ghi đè: thêm `focus:border-border-control focus:ring-0 focus-visible:border-focus focus-visible:ring-2`, hoặc tách `controlClasses` thành phần chung + phần focus — chọn cách ít đụng `input.tsx` nhất); `data-[state=open]:border-focus data-[state=open]:ring-2 data-[state=open]:ring-focus`; chữ `truncate` + `title={label}`; placeholder `text-muted`; `ChevronDown size-4 text-muted transition-transform group-data-[state=open]:rotate-180`.
  - Khung: portal, `w-(--radix-popover-trigger-width)`, `sideOffset={8}` (= `mt-2`), `rounded-2xl p-1`, nền/viền/bóng như khung dropdown ở `overlay.md`.
  - Ô tìm: icon `Search` trái, đường chia dưới tràn hai mép (âm lề bằng `p-1`).
  - Danh sách: `max-h-83 overflow-y-auto`, `p-1 pr-0 [scrollbar-gutter:stable] [&::-webkit-scrollbar-track]:my-4`; mục `min-h-10 py-2.5 rounded-xl gap-1 text-pretty` (không `truncate`); `data-[selected=true]:bg-item-hover` (cmdk dùng `data-selected` cho mục đang sáng); mục đang chọn `font-medium` + `Check size-4` căn phải.
  - Rỗng: một dòng `text-muted` căn giữa, chữ từ `emptyText`, **không nhắc lại từ khoá**.
  - Mở ra: `Command value` khởi tạo bằng nhãn mục đang chọn → mục đó sáng trước và `scrollIntoView({block:'nearest'})`.
- **Modal:** hiện không ô nào trong 7 ô nằm trong Drawer/Dialog (đã grep) → không cần gì thêm. Ghi vào docs: dùng trong Drawer thì để Popover `modal` và cho phép tương tác như ghi chú `keepModalOpenForToasts`; nếu cần thì làm sau (YAGNI).
- Không mã màu cứng (`tests/unit/ui/no-raw-hex*`). Không chữ "Python"/"1:1".
- File < 200 dòng; nếu `combobox.tsx` vượt thì tách phần danh sách sang `combobox-list.tsx`.

## Architecture
`Combobox` (client) giữ `open` + `query`; `PopoverPrimitive.Root` → `Trigger asChild` (button) → `Portal` → `Content` → `Command shouldFilter={false}` → `Command.Input` (controlled `query`) → `Command.List` → `Command.Empty` / `Command.Item value={o.value} keywords=[]` × `filterOptions(options, query)`. `onSelect(v)` → `onChange(v)`, `setOpen(false)`, `setQuery('')`.

## Related files
**Tạo:** `components/ui/combobox.tsx`, `lib/ui/search-normalize.ts`, `tests/unit/ui/search-normalize.test.ts`, `tests/unit/ui/combobox.test.ts`
**Sửa:** `package.json`, `package-lock.json`, `components/features/design-system/form-control-states.tsx`, `docs/design-system.md`, có thể `components/ui/input.tsx` (chỉ nếu tách lớp focus), có thể `tests/unit/ui/helpers.tsx` (polyfill jsdom, xem Rủi ro)

## File ownership
Chỉ các file ở "Related files" trên. Không đụng trang/feature nào (thuộc phase 02).

## Implementation steps
1. `npm view @radix-ui/react-popover@1.3.1 time` và `cmdk@1.1.1` kiểm lại ngày (≥ 2 tuần) → `npm install --save-exact @radix-ui/react-popover@1.3.1 cmdk@1.1.1`; `npm ls @radix-ui/react-dialog` thấy một bản.
2. Viết `lib/ui/search-normalize.ts` + test: "Giáng Sinh"/"giang sinh", "Đà Lạt"/"da lat", "ĐÀ"/"đà", tổ hợp NFC vs NFD, query rỗng, không khớp → `[]`, giữ thứ tự.
3. Viết `components/ui/combobox.tsx` theo Requirements; `'use client'`; dùng `cn`, icon lucide.
4. `tests/unit/ui/combobox.test.ts` (Testing Library + userEvent, `renderUi`, `seriousViolations`): (a) `getByRole('combobox', {name})` qua `<label htmlFor>`, hiện placeholder; (b) focus + `ArrowDown` mở, focus vào ô tìm; (c) gõ "giang" → chỉ còn "Giáng sinh"; (d) `Enter` → `onChange('christmas')`, đóng, focus về nút, nút hiện nhãn; (e) gõ "zzz" → đúng một dòng `emptyText`, không chứa "zzz"; (f) `Esc` đóng, focus về nút; (g) axe sạch khi đóng và khi mở; (h) mục đang chọn có `aria-selected`/check khi mở lại.
5. Thêm khối "Combobox (danh sách dài, có tìm)" vào `form-control-states.tsx`: thường / đã chọn / vô hiệu, dữ liệu mẫu ≥ 10 mục có dấu (ví dụ tên mùa, collection). Giữ khối Select gốc.
6. `docs/design-system.md`: dòng 48 thêm `combobox` vào danh sách và sửa câu "Native `<select>` … on purpose" thành: native cho danh sách ngắn cố định; `Combobox` (Radix Popover + cmdk) cho danh sách dài / lấy từ dữ liệu (> 8 mục). Thêm gạch đầu dòng **Combobox** ở "Contracts": API, `onChange(string)`, mục `''`, lọc bỏ dấu, phím, ghi chú Drawer, chữ cứng chờ i18n.
7. `npm run typecheck && npm run lint && npx vitest run --config vitest.required.ts tests/unit/ui` (kiểm `vitest.required.ts` có gom `tests/unit/ui/*.test.ts` mới vào không; nếu danh sách tường minh thì thêm 2 file).
8. Commit: `git add` đúng các file trên → `feat(ui): add searchable Combobox primitive`.

## Todo
- [x] Cài, ghim 2 gói (`@radix-ui/react-popover@1.3.1`, `cmdk@1.1.1`, exact)
- [x] `search-normalize.ts` + test
- [x] `combobox.tsx` (tách phần danh sách thành `combobox-panel.tsx`, khác tên `combobox-list.tsx` trong plan)
- [x] `combobox.test.ts` (18 ca cùng `search-normalize` đều xanh; chưa đối chiếu từng ca với 8 ca yêu cầu)
- [x] Demo design-system (`form-control-states.tsx`)
- [x] `docs/design-system.md`
- [x] typecheck / lint / test xanh (test chạy full suite: 4442 passed)
- [ ] Commit chỉ file của phase — chưa commit, chờ user duyệt. Owner: main agent

## Success criteria
- [x] Test mới xanh
- [ ] Trang `/design-system` đo đúng skill (nút 44/40 px, khung rộng bằng nút, `max-h` 332 px, mục đang chọn có check): chưa đo. Owner: tester
- [x] `no-raw-hex` xanh (trong full suite)
- [x] Chưa trang nào đổi hành vi ở phase này (phase 02 mới đổi trang)

## Risks
| Rủi ro | Khả năng / Tác động | Đối phó |
|---|---|---|
| jsdom thiếu `ResizeObserver`, `scrollIntoView`, `hasPointerCapture` (Radix/cmdk cần) → test vỡ | Cao / TB | Polyfill tối thiểu trong file test (hoặc `helpers.tsx` nếu phase 02 cũng cần); không thêm setupFile toàn cục nếu không bắt buộc |
| `controlClasses` dùng `focus:` → nút giữ dáng mở sau khi đóng bằng chuột | TB / Thấp | Ghi đè sang `focus-visible:` như Requirements; test trực quan ở demo |
| `cmdk` 1.1.1 cũ (2025) với React 19.3 | Thấp / TB | peerDeps cho `^19`; test component chạy thật trên React của repo |
| `cmdk` chấm điểm/sắp xếp lại | Thấp / TB | `shouldFilter={false}`, tự lọc |

## Security
Không có dữ liệu nhạy cảm; nhãn render dạng text (React escape).

## Next steps
Phase 02 dùng `Combobox` ở 7 chỗ.
