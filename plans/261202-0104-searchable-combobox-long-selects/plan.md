---
title: "Ô chọn có tìm kiếm (Combobox) cho các danh sách dài"
description: "Thêm components/ui/combobox.tsx (Radix Popover + cmdk), lọc không phân biệt hoa thường và dấu tiếng Việt; chỉ thay cho 7 ô chọn dài / lấy từ dữ liệu."
status: code complete (chưa commit)
priority: P2
effort: 6h
branch: main
tags: [ui, combobox, select, a11y, design-system]
created: 2026-12-02
work_type: feature
spec_waived: "Bỏ qua spec (Recommended)"
relatedPlans: [261201-1558-evondevkit-ui-ux-redesign, 261201-1739-i18n-vietnamese-english]
---

# Ô chọn có tìm kiếm (Combobox) cho các danh sách dài

App `pdp-audit-web/` (git root, `main`). Theo `ui-ux/references/components/choice-controls.md` § "Select": trên 8 mục thì danh sách tự dựng có ô tìm ở đầu. Ô ngắn giữ `<select>` gốc (`components/ui/select.tsx`) — quyết định của người dùng, không mở lại.

**Đổi sang Combobox (7 ô):** Collection (`report-form.tsx`, `prepare-step.tsx`), Mùa (`report-form.tsx`), bộ lọc `item` "Check" và `config` "Configuration" (`listing-filter-bar.tsx` qua `FilterBar`), `unit` "Đơn vị" (`/rules/history`), "File nhập" (`import-step.tsx`).
**Giữ `Select` gốc:** Phạm vi, Kết quả, Review, Sentiment, Nhóm check, Nguồn, Audit, `ReviewStatusSelect`.

## Phases

| Phase | Name | Status |
|---|---|---|
| 01 | [Thành phần `Combobox` + hàm chuẩn hoá chuỗi tìm + demo + docs](phase-01-combobox-primitive-and-search-normalizer.md) (3h) | completed (chưa commit) |
| 02 | [Thay 7 ô dài, cờ `searchable` cho FilterBar, sửa test, kiểm tra, commit](phase-02-adopt-combobox-on-long-selects-and-update-tests.md) (3h) | completed (chưa commit; commit và thử tay còn mở) |

## Trạng thái đối chiếu (2026-12-02)

Đã xong, có bằng chứng: typecheck 0, lint 0, `npm test` 4442 passed, build 0, Playwright 18/18 (image-check, collection-review, rules-browser, accessibility, export, done-reopen, jobs-offline-429), reviewer 9/10 không có lỗi critical. Chữ "Python"/"1:1" không hiện trong UI.

Còn mở:
- Commit 2 commit (phase 01, phase 02). Owner: user duyệt, main agent thực hiện. Xong khi `git log` có 2 commit đúng file ownership.
- Docs FilterBar (`docs/design-system.md`, mục FilterBar, thêm `searchable`): chưa có bằng chứng. Owner: main agent. Xong khi diff có dòng `searchable` trong mục FilterBar.
- Đo kích thước trên `/design-system` (nút 44/40px, `max-h` 332px): chưa đo. Owner: tester. Xong khi có số đo.
- Thử tay 6 ô còn lại và gõ không dấu khớp tiêu đề tiếng Việt (ví dụ "giang sinh" → "Giáng sinh"): chưa thử, mới có unit test. Owner: tester. Xong khi có ảnh/kết quả Playwright MCP.

## Lệch so với plan

| Lệch | Lý do | Chi phí |
|---|---|---|
| File tên `combobox-panel.tsx`, không phải `combobox-list.tsx` | Giữ `combobox.tsx` dưới 200 dòng | Không. Chỉ đổi tên |
| Report form bỏ option `''` ("Chọn collection…", "Chọn mùa…") | Để placeholder mờ hiện đúng; option `''` chọn được làm placeholder biến mất | Một assertion RED→GREEN mới trong `tests/unit/pages/pages-render-direct.test.ts` |
| E2E `image-check` đổi `toHaveValue` → `toHaveText` nhãn đầy đủ (locator `exact: true`) | Nút combobox không còn `value` | Tester xem là tương đương, không nới |
| E2E cần `E2E_PYTHON_DB=plans/261201-1558-evondevkit-ui-ux-redesign/dev-data/python-golden-copy.db` | Snapshot dữ liệu golden | Không |
| Chạy một Playwright tại một thời điểm trên một repo | Hai lần chạy chồng nhau xoá `test-results/` và đụng port cố định, làm 4 spec đỏ giả (run 1 vô hiệu) | Phải chờ tuần tự |
| Gen gate bị bỏ qua theo yêu cầu user | User quyết định | Không kiểm chứng phần gen |

## Rủi ro mở

| Rủi ro | Owner | Đối phó |
|---|---|---|
| Commit lẫn file ngoài phạm vi: repo có ~25 file chưa commit, `docs/pdp-check-mechanism.html` (untracked) và `plans/` | user / main agent | Chỉ `git add` đúng file ownership; không `git add -A` |
| `docs/design-system.md` có thay đổi của cả phase 01 lẫn phase 02 trong cùng working tree | main agent | Phase 01 commit dùng `git add -p` để tách hunk FilterBar sang phase 02 |
| Tên truy cập tiếng Việt chưa thử với dữ liệu thật (không có collection tiếng Việt trên màn hình lúc test) | tester | Unit test `search-normalize` đã phủ; thử tay theo mục trên |
| Chữ mới tiếng Việt cứng (chờ i18n) | i18n plan 261201-1739 | Đã thêm ghi chú vào phase 02 của i18n |

## Luồng dữ liệu
`options {value,label}[]` + `value` → nút mở (role `combobox`, hiện `label` của mục đang chọn hoặc placeholder) → mở Popover → ô tìm (state cục bộ) → `filterOptions(options, query)` (lib/ui, bỏ dấu + `đ→d`, không phân biệt hoa thường) → `cmdk` hiển thị (`shouldFilter={false}`) → chọn → `onChange(value: string)` → đóng, focus về nút. Hợp đồng `onChange` đổi từ `ChangeEvent` sang `string`: mỗi chỗ gọi sửa một dòng.

## Phụ thuộc
- Trong plan: `01 → 02` (tuần tự, không chạy song song → không có tranh chấp file).
- Thư viện (đã kiểm `npm view`, 2026-12-02): `@radix-ui/react-popover@1.3.1` (phát hành 2026-10-12), `cmdk@1.1.1` (2025-03-14). Ghim đúng phiên bản. `cmdk` kéo `@radix-ui/react-dialog ^1.1.6` — repo đã có 1.3.1, npm gộp được.
- Ngoài: UI `261201-1558` (token, `controlClasses`) đã có. i18n `261201-1739` **chưa chạy**: chữ mới ("Tìm…", "Không tìm thấy … nào") để cứng tiếng Việt; **i18n phase 02 phải tính thêm `components/ui/combobox.tsx` và các prop `searchPlaceholder`/`emptyText` ở 6 chỗ gọi** (ghi chú này cũng thêm vào plan i18n khi làm phase 02 ở đây).

## Ma trận test
| Lớp | Nội dung |
|---|---|
| Unit (lib) | `normalizeForSearch` / `filterOptions`: hoa thường, dấu, `đ/Đ`, chuỗi rỗng trả hết |
| Unit (component, jsdom) | render + tên từ `<label htmlFor>`, mở bằng phím, lọc có dấu, chọn, trạng thái rỗng, Esc trả focus, axe sạch |
| Unit (trang, sửa lại) | `image-check-page`, `image-check-prepare-reset`, `image-check-import`, `pages-render-direct`, `filter-bar` (+1 ca `searchable`) |
| E2E | `image-check.spec.ts` dòng 23 (đổi `toHaveValue` → `toHaveText`), `accessibility.spec.ts` sạch axe |

## Hoàn tác
Mỗi phase là một commit riêng. Phase 02 hỏng → revert commit 02, các trang về `Select` gốc; Combobox vẫn nằm trong demo, vô hại. Phase 01 revert → gỡ 2 gói khỏi `package.json` + lockfile.

## Xong là khi
`npm run typecheck`, `npm run lint`, `npm test` xanh; `npx playwright test image-check collection-review rules-browser accessibility` xanh; 7 ô mở ra có ô tìm, gõ "giang sinh" khớp "Giáng sinh"; 8 ô ngắn vẫn là `<select>`; trong UI không có chữ "Python" hay "1:1".

## Lưu ý commit
Repo đang có ~25 file chưa commit của việc khác. Chỉ `git add` đúng danh sách file trong mục "File ownership" của từng phase, không `git add -A` / `.`.
