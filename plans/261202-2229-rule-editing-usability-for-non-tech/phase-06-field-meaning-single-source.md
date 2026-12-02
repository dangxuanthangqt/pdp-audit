# Phase 06 — Nghĩa từng trường: một nguồn dùng chung + nút ⓘ tại chỗ

## Context Links
- **Nguồn nội dung:** `plans/261202-2229-rule-editing-usability-for-non-tech/setting-explanations-draft-vi.md` — chủ dự án tự viết bản tiếng Việt; **không tạo/ghi đè tệp này**. Chủ dự án duyệt câu chữ trước khi đưa vào messages.
- Dữ liệu ẩn có sẵn: `decision.note`, ví dụ trong spec `pdp-audit-web/docs/spec/06-mo-rong-quy-tac.md` §4–5, `purpose` trong `rules/catalog/*.yaml`
- Popover có sẵn trong dự án: `@radix-ui/react-popover` (dùng bởi `components/ui/combobox*.tsx`)
- Phase 05 `lib/views/rule-last-change.ts`; form `components/features/rules-edit/{fields,profile,shared-units}/**`

## Overview
P2 · 10h · pending · chờ 05. Phase trang (cổng skill). Thêm yêu cầu của chủ dự án 02/12: nút ⓘ cạnh nhãn mọi cài đặt.

## Key Insights
- **Một nguồn** cho 3 nơi dùng: form (ⓘ + gợi ý dưới ô), hướng dẫn (`/guide/rule-file`, phase 15), gói "Sao chép cho AI" (phase 13). Nguồn = messages, một nhóm khoá mỗi cài đặt; danh sách cài đặt có nghĩa = một file TS liệt kê mã cài đặt → test gác. Phase 17 sẽ nhập danh sách này vào khai báo cài đặt (không viết lại).
- Mã cài đặt = mẫu trường của form (`price`, `name.patterns`, `thresholds.old_sku_max`, `seasons.occasions[].keywords`…) — cùng mã `data-field` của phase 01.
- Bấm là đường chính (di chuột không dùng được trên máy cảm ứng và với bàn phím); di chuột/focus chỉ hiện một dòng.
- "Do ai quyết định" lấy dữ liệu thật: `decision` đã lưu (người, nguồn, `note`) + lần sửa cuối từ lịch sử; không có → "Chưa ghi ai quyết định".

## Requirements
1. Nhóm khoá messages mỗi cài đặt, namespace `ruleSettingHelp` (`messages/{vi,en}/rule-setting-help.json`): `<mã>.short` (một dòng), `.purpose` ("Dùng để làm gì"), `.example` ("Ví dụ", giá trị thật), `.ifWrong` ("Nhập sai thì sao"), `.hint` (gợi ý dưới ô, tuỳ chọn = `short`). Tiếng Việt lấy từ tệp nháp của chủ dự án sau khi duyệt; tiếng Anh viết cùng commit.
2. `lib/rules/meaning/setting-help-keys.ts`: danh sách mã cài đặt có nghĩa (mọi khoá của 8 nhóm chung + trường chính của hồ sơ: giá, cách tính giá, mẫu tên, `cover_inside`, `audited`, nhóm). Hàm thuần `settingHelpText(t, mã)` → 4 phần dạng chữ trơn (dùng cho gói AI + hướng dẫn).
3. `SettingHelpButton` (cạnh nhãn, trong `FieldShell` khi có mã):
   - Nút ⓘ có tên truy cập "Giải thích: {nhãn}"; di chuột/focus → một dòng `short` (gắn `aria-describedby`).
   - Bấm / Enter / Space / chạm → popover 4 phần: "Dùng để làm gì" · "Ví dụ" · "Nhập sai thì sao" · "Giá trị hiện tại do ai quyết định" (từ `decision` + lần sửa cuối) + link "Xem hướng dẫn đầy đủ" (`/guide/rule-file#<mã>` khi trang có; trước đó `/guide/rules`).
   - Esc đóng và trả focus về nút; Tab đi trong popover; axe sạch; không che ô đang nhập trên màn 375.
4. Gợi ý một dòng dưới ô **luôn hiện** (không ẩn sau ⓘ).
5. Đầu mỗi nhóm/phần: một đoạn "Nhóm này dùng cho…" (khoá `group.<tên>`).

## Architecture / Data flow
```
setting-explanations-draft-vi.md (chủ dự án) ─duyệt─► messages/{vi,en}/rule-setting-help.json
setting-help-keys.ts (danh sách mã) ─┬─► FieldShell(code) ─► SettingHelpButton ─► Radix Popover
                                     ├─► settingHelpText() ─► gói AI (13), hướng dẫn (15)
                                     └─► test gác: mỗi mã có đủ khoá vi+en; mỗi mã có ô thật trong form
decision (giá trị form, chỉ đọc) + lastChangeOf() (05) ─► phần "do ai quyết định"
```

## Related Code Files
- Tạo: `lib/rules/meaning/{setting-help-keys,setting-help-text}.ts`, `components/features/rules-edit/fields/{setting-help-button,setting-help-popover,field-hint}.tsx`, `messages/{vi,en}/rule-setting-help.json`, `tests/unit/rules-meaning/{setting-help-coverage,setting-help-text}.test.ts`, `tests/unit/rules-edit-ui/setting-help-button.test.ts`, `tests/e2e/rules-setting-help.spec.ts`
- Sửa: `fields/field-shell.tsx` (nhận `code`), các section hồ sơ + form nhóm chung (truyền `code`, đoạn đầu nhóm), `messages/*/index.ts`, `tests/e2e/accessibility.spec.ts` (+ trạng thái popover mở)
- Không đụng: `components/ui/**` (popover dựng trong `rules-edit/fields`, dùng Radix trực tiếp như combobox), tệp nháp của chủ dự án

## Implementation Steps
1. Chờ chủ dự án xong + duyệt tệp nháp; đối chiếu từng câu với code (câu "nhập sai thì sao" phải đúng hành vi thật — ghi chỗ lệch vào đề xuất cổng).
2. RED test gác: mỗi mã trong `setting-help-keys` có `short/purpose/example/ifWrong` ở vi và en, không chữ cấm; mỗi mã khớp một mẫu trường trong `formFieldDescriptors` (không mã mồ côi).
3. RED jsdom: Enter mở, Esc đóng + focus về nút, `aria-expanded` đúng; phần "do ai quyết định" hiện `decision.note` khi có.
4. Cổng skill (đề xuất: vị trí ⓘ, cỡ popover, gợi ý dưới ô) → dựng → probe 375/1280 vi+en.
5. Commit dáng; commit chữ (§8, §9).

## Todo List
- [ ] Nội dung vi duyệt từ tệp nháp → messages; en
- [ ] Danh sách mã + hàm chữ trơn + test gác
- [ ] Nút ⓘ + popover (bàn phím, Esc, chạm) + gợi ý dưới ô
- [ ] Đoạn đầu nhóm
- [ ] E2E + axe (popover mở)

## Success Criteria
Test gác xanh (100 % mã có 4 phần vi+en); axe 0 serious/critical với popover mở; E2E: chạm/Enter mở, Esc đóng; gói AI và hướng dẫn chỉ đọc qua `settingHelpText` (grep không thấy chép câu).

## Test matrix
| Lớp | Gì |
|---|---|
| Unit | phủ khoá vi/en, chữ cấm, khớp mẫu trường, chữ trơn |
| jsdom | bàn phím, Esc, focus, `decision` |
| E2E + axe | mở bằng chuột/bàn phím, 375 + 1280 |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Câu giải thích sai so với hành vi thật | M | H | Bước 1 đối chiếu code; chủ dự án duyệt |
| Tệp nháp chưa xong làm chậm phase | M | M | Dựng khung + test gác với vài mã trước; nội dung vào commit chữ |
| Popover che ô trên màn nhỏ | M | L | Radix `collisionPadding`, probe 375 |

## Rollback
`git revert` 2 commit.

## Security Considerations
Nội dung tĩnh từ messages; `decision.note` hiện dạng chữ (React escape).

## Next Steps
07, 13 (gói AI), 15 (hướng dẫn), 17 (khai báo nhập danh sách mã).
