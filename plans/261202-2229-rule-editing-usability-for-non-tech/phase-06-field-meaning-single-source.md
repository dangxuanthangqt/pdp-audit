# Phase 06 — Nghĩa từng trường: một nguồn dùng chung + nút ⓘ tại chỗ

## Context Links
- **Nguồn nội dung:** `plans/261202-2229-rule-editing-usability-for-non-tech/setting-explanations-draft-vi.md` — chủ dự án tự viết bản tiếng Việt; **không tạo/ghi đè tệp này**. Đã viết đủ 9 nhóm (03/12/2026); còn 3 chỗ ⚠️ chờ dev xác nhận (thứ tự dòng dịp lễ, "Chỉ cần Front", "Không cần với mẫu cũ").
- **Nguồn nghĩa đã có trong code (dùng lại, không tạo nguồn thứ hai):** `components/features/guide-rule-file/field-meaning-keys.ts` (tên trường/đường dẫn → khoá), `field-rows.ts`, `messages/{vi,en}/guide-rule-file.json` (`field.<khoá>`, một câu mỗi trường), test gác `tests/unit/rules-edit/guide-field-rows.test.ts` (trường trong schema thiếu câu → đỏ).
- Popover có sẵn trong dự án: `@radix-ui/react-popover` (dùng bởi `components/ui/combobox*.tsx`)
- Phase 05 `lib/views/rule-last-change.ts`; form `components/features/rules-edit/{fields,profile,shared-units}/**`

## Overview
P2 · 8h · code xong cho 14 trường chính (nhánh `usability-phase-06`); còn các việc ở mục "Chưa làm" · chờ 05 (code xong). Phase trang (cổng skill). Yêu cầu của chủ dự án 02/12: nút ⓘ cạnh nhãn mọi cài đặt.

**Thu gọn 03/12/2026:** bản trước định tạo namespace `ruleSettingHelp` + `setting-help-keys.ts` riêng → hai nguồn nghĩa cho cùng một trường (trang `/guide/rule-file` của plan 0025 phase 09 đã có bảng nghĩa + test gác). Nay mở rộng nguồn đang có. Gói AI (13) và hướng dẫn nhờ AI (15) đã hoãn → không cần hàm chữ trơn `settingHelpText` ở phase này. Làm trước cho các trường chính; các trường còn lại vào sau theo cùng khung.

## Key Insights
- **Một nguồn**: khoá của `field-meaning-keys.ts` là mã nghĩa của trường. Câu hiện có `field.<khoá>` = phần "Dùng để làm gì". Thêm các phần còn thiếu cạnh nó: `fieldHelp.<khoá>.short` · `.example` · `.ifWrong` (cùng tệp `guide-rule-file.json` hoặc tệp anh em do `index.ts` gộp; chốt khi làm, ghi vào đây). Trang hướng dẫn và nút ⓘ đọc cùng khoá.
- Đường dẫn trường của form (mã `data-field` phase 01) → khoá qua cùng hàm tra của `field-meaning-keys.ts` (cần export hàm tra nếu chưa có).
- Bấm là đường chính (di chuột không dùng được trên máy cảm ứng và với bàn phím); di chuột/focus chỉ hiện một dòng.
- "Do ai quyết định" lấy dữ liệu thật: `decision` đã lưu (người, nguồn, `note`; từ phase 05 mỗi lần sửa trong app đều tự ghi) + lần sửa cuối từ lịch sử (`lastChangeOf`); không có → "Chưa ghi ai quyết định".
- Bảng ký hiệu mẫu tên (`{name}`, `{n}`, `[…]`, phase 10 thu gọn) là phần "Ví dụ" của trường mẫu tên.

## Requirements
1. Mở rộng nguồn nghĩa có sẵn: thêm `short` / `example` / `ifWrong` cho **trường chính trước**: giá + cách tính giá, mẫu tên (`patterns`, `pattern_set`), `cover_inside`, `audited`, nhóm, 3 khoá `thresholds`, từ khoá dịp lễ. Tiếng Việt lấy từ tệp nháp sau khi duyệt; tiếng Anh viết cùng commit.
2. Test gác mở rộng: mỗi khoá trong danh sách "trường chính" có đủ `short/example/ifWrong` ở vi và en, không chữ cấm. Trường ngoài danh sách chưa bắt buộc (nút ⓘ chỉ hiện câu "Dùng để làm gì" có sẵn).
3. `SettingHelpButton` (cạnh nhãn, trong `FieldShell` khi có mã trường):
   - Nút ⓘ có tên truy cập "Giải thích: {nhãn}"; di chuột/focus → một dòng `short` (gắn `aria-describedby`).
   - Bấm / Enter / Space / chạm → popover: "Dùng để làm gì" · "Ví dụ" · "Nhập sai thì sao" · "Giá trị hiện tại do ai quyết định" + link "Xem hướng dẫn đầy đủ" (`/guide/rule-file` tới đúng dòng của trường nếu bảng có anchor).
   - Esc đóng và trả focus về nút; Tab đi trong popover; axe sạch; không che ô đang nhập trên màn 375.
4. Gợi ý một dòng dưới ô **luôn hiện** cho trường chính (không ẩn sau ⓘ).
5. ~~Đoạn "Nhóm này dùng cho…" đầu mỗi nhóm~~ — bỏ khỏi phase này (làm sau nếu chủ dự án thấy thiếu).

## Architecture / Data flow
```
setting-explanations-draft-vi.md ─duyệt─► messages/{vi,en}/guide-rule-file.json (field.* có sẵn + fieldHelp.* mới)
field-meaning-keys.ts (tra đường dẫn → khoá) ─┬─► bảng nghĩa /guide/rule-file (như cũ)
                                              ├─► FieldShell(code) ─► SettingHelpButton ─► Radix Popover
                                              └─► test gác: schema ↔ khoá ↔ câu vi+en
decision (giá trị form, chỉ đọc) + lastChangeOf() (05) ─► phần "do ai quyết định"
```

## Related Code Files
- Tạo: `components/features/rules-edit/fields/{setting-help-button,setting-help-popover,field-hint}.tsx`, `tests/unit/rules-edit-ui/setting-help-button.test.ts`, `tests/e2e/rules-setting-help.spec.ts`
- Sửa: `components/features/guide-rule-file/field-meaning-keys.ts` (export hàm tra nếu cần), `messages/{vi,en}/guide-rule-file.json`, test gác `guide-field-rows.test.ts` (thêm kiểm phần mới), `fields/field-shell.tsx` (nhận `code`), section hồ sơ + form nhóm chung có trường chính (truyền `code`), `tests/e2e/accessibility.spec.ts` (+ trạng thái popover mở)
- Không đụng: `components/ui/**` (popover dựng trong `rules-edit/fields`, dùng Radix trực tiếp như combobox), tệp nháp của chủ dự án

## Implementation Steps
1. Dev trả lời 3 chỗ ⚠️ trong tệp nháp (đọc code: thứ tự dịp lễ, `front`, `old_exempt`) → gửi chủ dự án; chủ dự án duyệt câu chữ.
2. Đối chiếu từng câu "Nhập sai thì sao" với hành vi thật; ghi chỗ lệch vào đề xuất cổng.
3. RED test gác (phần mới cho trường chính, vi+en); RED jsdom: Enter mở, Esc đóng + focus về nút, `aria-expanded` đúng; phần "do ai quyết định" hiện `decision.note` khi có.
4. Cổng skill (vị trí ⓘ, cỡ popover, gợi ý dưới ô) → dựng → probe 375/1280 vi+en.
5. Commit dáng; commit chữ (§8, §9).

## Todo List
- [x] Trả lời ⚠️ từ code: "Chỉ cần Front" = cần dòng `Front:` (thiếu → Kiểm thủ công); "Không cần với mẫu cũ" = thẻ đơn có SKU ≤ mốc SKU cũ thì Bỏ qua, mẫu mới vẫn cần; "Không cần" = mục ra Bỏ qua; "Bắt buộc" = coi như thẻ đơn. Thứ tự dòng dịp lễ: chưa kiểm, dòng đó không đưa vào nội dung. **Chủ dự án chưa duyệt chữ** (câu hỏi mở 2/7).
- [x] Nội dung vi + en vào `guide-rule-file.json` → `fieldHelp.<khoá>.{short,what,example,ifWrong}` cho 14 khoá: configuration, group, audited, method, nonLicense, license, patterns, patternSet, coverInside, oldSkuMax, wreathNewMin, minParagraphWords, keywords, excludeKeywords. Lệch plan: thêm phần `what` (lời thường, từ bản nháp) thay vì dùng câu `field.<khoá>` — câu đó viết cho người sửa tệp (có `<code>`, "auto", "old_exempt"), không hợp với người không rành kỹ thuật. Cùng namespace, cùng khoá nên vẫn một nguồn.
- [x] Test gác `setting-help-content.test.ts` (đủ 4 phần vi+en, không chữ cấm, khoá khớp `MEANING_KEYS`, không dư) + `HELP_KEYS`/`helpKeyOf` trong `field-meaning-keys.ts`
- [x] Nút ⓘ + popover Radix (`fields/setting-help.tsx`, gắn trong `FieldShell` và nhãn `ListEditor`); Enter/chạm mở, Esc đóng + trả focus, axe sạch (jsdom, popover mở); gợi ý `short` luôn hiện dưới ô khi trường chưa có gợi ý riêng
- [ ] E2E + axe thật (popover mở, 375 + 1280) — cần bản golden hợp lệ
- [x] Sửa sau review (nhánh `usability-phase-06-fixes`): ô giá lặp trong dòng bảng (`packs[]`, `*.non_license`…) không có ⓘ nữa; nhóm (fieldset) đặt tên bằng chữ, không kèm nút ⓘ; dòng tóm tắt ẩn cho trình đọc (`aria-hidden`) để không đọc hai lần; test: dòng giá không có ⓘ, tên nhóm, `aria-describedby` = [gợi ý, lỗi], mọi chuỗi qua ICU + cùng placeholder vi/en.
- Còn mở từ review (gợi ý, chưa làm): gộp ép kiểu `useTranslations` vào một hook; gộp `TOKENS` còn lặp ở 3 file khác; báo "mở tab mới" cho link; test Tab trong popover và ⓘ của `ListEditor`.

**Chưa làm (cố ý, ghi để làm sau):**
- Phần "Giá trị hiện tại do ai quyết định" trong popover: `FieldShell` không có giá trị `decision`; cần đưa nó qua context từng form (hồ sơ + 8 nhóm) — nên tách một phase nhỏ.
- Dòng `short` khi rê chuột: không vẽ tooltip (không dùng được trên cảm ứng/bàn phím); `short` là mô tả của nút cho trình đọc màn hình và là gợi ý cố định dưới ô.
- Link "Xem hướng dẫn đầy đủ" mở `/guide/rule-file` (tab mới), chưa tới đúng dòng của trường (bảng chưa có anchor).
- Các trường ngoài 14 khoá (từ khoá ngoại lệ, từ thương hiệu, người nhận, Odoo column…): thêm khoá vào `HELP_KEYS` + nội dung.
- Cổng `evon:ui-ux` (vị trí ⓘ, cỡ popover, 375/1280).

## Success Criteria
Không có nguồn nghĩa thứ hai (grep: câu giải thích chỉ ở `guide-rule-file.json`); test gác xanh cho trường chính vi+en; axe 0 serious/critical với popover mở; E2E: chạm/Enter mở, Esc đóng.

## Test matrix
| Lớp | Gì |
|---|---|
| Unit | phủ khoá vi/en của trường chính, chữ cấm, tra đường dẫn → khoá |
| jsdom | bàn phím, Esc, focus, `decision` |
| E2E + axe | mở bằng chuột/bàn phím, 375 + 1280 |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Câu giải thích sai so với hành vi thật | M | H | Bước 2 đối chiếu code; chủ dự án duyệt |
| Câu ở trang hướng dẫn và ở ⓘ lệch nhau | L | M | Cùng khoá messages, không chép |
| Popover che ô trên màn nhỏ | M | L | Radix `collisionPadding`, probe 375 |

## Rollback
`git revert` 2 commit.

## Security Considerations
Nội dung tĩnh từ messages; `decision.note` hiện dạng chữ (React escape).

## Next Steps
07, 10 (bảng ký hiệu vào popover mẫu tên).
