# Phase 02 — Thay 7 ô dài, cờ `searchable` cho FilterBar, sửa test, kiểm tra, commit

## Context links
- Phase 01: `components/ui/combobox.tsx`, `lib/ui/search-normalize.ts`
- `pdp-audit-web/docs/design-system.md` mục **FilterBar** (dòng 58)
- `lib/ui/url-filters.ts`, `components/data-table/filter-bar.tsx`

## Overview
Ưu tiên P2 · completed (chưa commit) · 3h · phase 01 đã xong. Thay `Select` bằng `Combobox` đúng 7 ô, sửa đúng các test đang dựa vào `<select>` của các ô đó, không nới assertion.

## Requirements
- `FilterField` thêm `searchable?: boolean` (chỉ có nghĩa với `type: 'select'`). `FilterBar`: `searchable` → `Combobox` với options `[{value:'', label:'Tất cả'}, ...field.options]`, `onChange={(v) => setFilters({[key]: v})}`; còn lại giữ `Select`. `parseFilters` không đổi (giá trị lạ trong URL vẫn bị bỏ).
- `listing-filter-bar.tsx`: `searchable: true` cho `item` và `config`. Không đụng `area`, `status`, `review`, `listing`.
- `app/(pages)/rules/history/page.tsx`: `searchable: true` cho `unit`. Không đụng `source` ("Nguồn").
- `report-form.tsx`: Collection (mục đầu `''` "Chọn collection…") và Mùa → `Combobox`; Phạm vi, Nhóm check, Kết quả, Review giữ `Select`.
- `prepare-step.tsx`: Collection → `Combobox` (`disabled={running}`); Sentiment giữ `Select`.
- `import-step.tsx`: File nhập → `Combobox`, mục đầu `ALL_FILES` "Tất cả N file", `disabled={running}`.
- Chữ mới cứng tiếng Việt, ví dụ: `searchPlaceholder` "Tìm collection" / "Tìm mùa" / "Tìm check" / "Tìm configuration" / "Tìm đơn vị" / "Tìm file"; `emptyText` "Không tìm thấy collection nào", … Không chữ "Python"/"1:1".
- Tên truy cập không đổi (vẫn `<label htmlFor>` → `combobox` cùng tên) để test và axe giữ nguyên ý.

## Test bị vỡ (đã grep 2026-12-02) và cách sửa
Thực tế chỉ **1** `selectOption` trong `tests/e2e` (`collection-review.spec.ts:42`, ô Review → **không đổi**). Không e2e nào chọn trên ô bị đổi → **không** thêm helper e2e `pickComboboxOption` (không có chỗ gọi, YAGNI).

| File:dòng | Vì sao vỡ | Sửa (giữ nguyên ý) |
|---|---|---|
| `tests/e2e/image-check.spec.ts:23` | `toHaveValue(COLLECTION)` trên `combobox` giờ là button | `toHaveText(<tên collection của COLLECTION>)` lấy từ fixture/read-model, không gõ cứng nếu tránh được |
| `tests/unit/pages/image-check-page.test.ts:55` | `selectOptions(getByLabelText('Collection'), 'holiday-card-packs')` | `pickComboboxOption(user, 'Collection', <nhãn>)` |
| `tests/unit/pages/image-check-prepare-reset.test.ts:32` | như trên | như trên |
| `tests/unit/pages/image-check-import.test.ts:41` | `getByRole('option', {name:'Tất cả 2 file'})` — option chỉ có khi mở | assert nút hiện "Tất cả 2 file"; mở rồi assert option |
| `tests/unit/pages/image-check-import.test.ts:58` | `selectOptions('File nhập', 'part-2.json')` | `pickComboboxOption(user, 'File nhập', /^part-2\.json/)` |
| `tests/unit/pages/pages-render-direct.test.ts:72` | `selectOptions(combobox 'Mùa', 'christmas')` | `pickComboboxOption(user, 'Mùa', <nhãn mùa christmas>)`; href assert giữ nguyên |

Không vỡ (đã kiểm, ô vẫn native): `filter-bar.test.ts` (ô "Trạng thái"), `listing-table.test.ts` (Review), `overlays-and-feedback.test.ts` (`ReviewStatusSelect`), `table-filter-header-extensions.test.ts`, `pages-render-direct.test.ts:68,70` (Kết quả, Phạm vi), `image-check-page.test.ts:36,92` (Sentiment). Thêm **1 ca** vào `filter-bar.test.ts`: field `searchable` render `combobox` không phải `<select>`, chọn → URL đổi, `page` reset; giá trị URL lạ vẫn bị bỏ.

Helper dùng chung (DRY, chỉ cho test): `pickComboboxOption(user, name, option)` trong `tests/unit/ui/helpers.tsx` — click `combobox` theo tên → click `option` theo tên. Polyfill jsdom từ phase 01 chuyển vào đây nếu các test trang cũng cần.

## Related files
**Sửa:** `lib/ui/url-filters.ts`, `components/data-table/filter-bar.tsx`, `components/features/listing/listing-filter-bar.tsx`, `app/(pages)/rules/history/page.tsx`, `components/features/rules-reports/report-form.tsx`, `components/features/image-check/prepare-step.tsx`, `components/features/image-check/import-step.tsx`, `docs/design-system.md` (mục FilterBar: thêm `searchable`), `tests/unit/ui/helpers.tsx`, `tests/unit/ui/filter-bar.test.ts`, `tests/unit/pages/image-check-page.test.ts`, `tests/unit/pages/image-check-prepare-reset.test.ts`, `tests/unit/pages/image-check-import.test.ts`, `tests/unit/pages/pages-render-direct.test.ts`, `tests/e2e/image-check.spec.ts`
**Tạo:** không.

## File ownership
Đúng danh sách trên. `components/ui/combobox.tsx` thuộc phase 01: cần sửa thì sửa ở đây kèm ghi chú trong commit, không tạo bản sao.

## Implementation steps
1. `url-filters.ts`: thêm `searchable?: boolean` + JSDoc. `filter-bar.tsx`: nhánh `searchable` (giữ < 200 dòng).
2. Bật cờ ở `listing-filter-bar.tsx` (`item`, `config`) và `rules/history/page.tsx` (`unit`).
3. Đổi 4 ô ở `report-form.tsx`, `prepare-step.tsx`, `import-step.tsx`; `onChange` nhận `string`; bỏ import `Select` nếu file không còn dùng.
4. Thêm `pickComboboxOption` vào `tests/unit/ui/helpers.tsx`; sửa 5 chỗ unit + 1 chỗ e2e theo bảng; thêm 1 ca `filter-bar`.
5. `docs/design-system.md` mục FilterBar: `searchable` dùng cho danh sách dài / lấy từ dữ liệu.
6. Kiểm: `npm run typecheck`, `npm run lint`, `npm test`, rồi `npx playwright test tests/e2e/image-check.spec.ts tests/e2e/collection-review.spec.ts tests/e2e/rules-browser.spec.ts tests/e2e/accessibility.spec.ts` (accessibility phải 0 lỗi serious/critical). `grep -rn "Python\|1:1"` trên các file vừa sửa (chỉ phần chữ hiển thị).
7. Thử tay `npm run dev`: 7 ô mở có ô tìm, gõ không dấu khớp có dấu; 8 ô ngắn vẫn native; phím Enter/Space/↓/Esc.
8. Commit: `git add` đúng danh sách file → `feat(ui): use searchable Combobox for long selects`. Cập nhật status plan.

## Todo
- [x] `searchable` trong `FilterField` + `FilterBar`
- [x] Bật cờ: item, config, unit
- [x] report-form (Collection, Mùa), prepare-step, import-step (report-form bỏ option `''`, xem Lệch)
- [x] Helper test + sửa 5 unit + 1 e2e + 1 ca mới (`filter-bar`)
- [ ] Docs FilterBar (`docs/design-system.md`, thêm `searchable`): chưa có bằng chứng trong báo cáo. Owner: main agent
- [x] typecheck / lint / test / e2e + axe xanh (e2e 18/18 trên bản sạch)
- [~] Thử tay: một phần. Đã kiểm Collection trên `/image-check` (↓, gõ, Enter, Esc, focus về nút, 390px và 1280px). Chưa thử 6 ô còn lại và gõ không dấu với tiêu đề tiếng Việt. Owner: tester
- [ ] Commit chỉ file của phase — chưa commit. Owner: main agent, sau khi user duyệt

## Success criteria
- [x] Mọi lệnh ở bước 6 xanh (typecheck, lint, `npm test`, Playwright 7 spec gồm accessibility)
- [x] Không assertion nào bị bỏ hay nới. `toHaveValue` → `toHaveText` là đổi cách đọc, tester đánh giá tương đương (cần user xác nhận)
- [x] Đúng 7 `combobox` tự dựng; 8 ô ngắn vẫn `<select>` (test không đổi vẫn xanh)
- [x] URL lọc (`item`, `config`, `unit`) chia sẻ/khôi phục được (ca mới trong `filter-bar`)

## Lệch so với plan
- Report form bỏ option `''` ("Chọn collection…", "Chọn mùa…") để placeholder mờ hiện đúng. Có assertion RED→GREEN mới trong `tests/unit/pages/pages-render-direct.test.ts`.
- E2E cần `E2E_PYTHON_DB=plans/261201-1558-evondevkit-ui-ux-redesign/dev-data/python-golden-copy.db`. Chạy một Playwright tại một thời điểm trên một repo.

## Risks
| Rủi ro | Khả năng / Tác động | Đối phó |
|---|---|---|
| Test trang vỡ ở chỗ chưa grep ra (đặt tên khác) | TB / Thấp | Chạy `npm test` đủ; sửa theo cùng mẫu helper |
| `FilterBar` trong `<Suspense>` + Popover portal gây lệch hydrate | Thấp / TB | Popover chỉ render nội dung khi mở; kiểm `next build` không cần nhưng `npm run dev` không cảnh báo hydrate |
| Nút hiện nhãn của giá trị URL lạ | Thấp / Thấp | `parseFilters` đã bỏ giá trị lạ → `''` → "Tất cả" |
| e2e image-check cần tên collection thật | TB / Thấp | Lấy nhãn từ fixture có sẵn trong `tests/e2e/support`; nếu không có thì dùng `toContainText` với handle không đủ → hỏi lại, không nới |

## Security
Không đổi luồng dữ liệu; giá trị vẫn qua `parseFilters` / API cũ.

## Next steps
i18n `261201-1739` phase 02: trích chữ của `combobox.tsx` và 6 chỗ gọi.
