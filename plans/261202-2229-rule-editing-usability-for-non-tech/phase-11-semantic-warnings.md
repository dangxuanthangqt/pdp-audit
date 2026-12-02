# Phase 11 — Cảnh báo theo nghĩa (không chặn)

## Context Links
- Kiểm hiện có: `lib/rules/edit/prepare-rule-change.ts`, `lib/rules/standard/issue-severity.ts` (đã có mức `warning`), `components/features/rules-edit/review/{issue-list,issue-row}.tsx`
- Hàm thử dịp lễ phase 04 `lib/rules/try/try-season-occasion.ts`; chính tả `lib/checks/spelling/**`

## Overview
P3 · 8h · pending · chờ 04, 07. Lib RED trước + hiện trong khối lỗi có sẵn. **Câu hỏi mở 5** (ngưỡng).

## Key Insights
- Hiện chỉ kiểm kiểu/cấu trúc. Lỗi hay gặp của người không rành kỹ thuật là **giá trị hợp lệ nhưng vô lý**.
- Cảnh báo không chặn → trả trong mảng issue với `severity: 'warning'` và mã riêng `SEMANTIC_*` → khối lỗi, khác biệt, xác nhận đã biết hiện mức cảnh báo; không đổi đường ghi.
- Tách khỏi `prepareRuleChange` lõi: một bước cuối `semanticWarnings(base, next, ctx)` gọi sau kiểm cấu trúc, chỉ khi không có lỗi chặn. Import tệp cũng nhận cảnh báo (cùng pipeline).

## Requirements
Cảnh báo (vi/en qua `ruleIssues.*`):
1. `SEMANTIC_KEYWORD_SHORT`: từ khoá dịp lễ / từ khoá tên ≤ 3 ký tự.
2. `SEMANTIC_KEYWORD_BROAD`: từ khoá dịp lễ khớp > 20 collection hoặc khớp collection của dịp khác (dùng hàm 04).
3. `SEMANTIC_THRESHOLD_JUMP`: ngưỡng số đổi > 50 % so với giá trị cũ.
4. `SEMANTIC_PRICE_JUMP`: giá đổi > 50 % hoặc giá = 0.
5. `SEMANTIC_WORD_LOOKS_MISSPELLED`: từ thêm vào danh sách cho phép không có trong từ điển và cách một ký tự với một từ có trong từ điển ("recieve" ~ "receive").
6. `SEMANTIC_PATTERN_MATCHES_NONE`: mẫu tên mới không khớp tên thật nào của cấu hình (dùng hàm 10 nếu có, không thì bỏ qua).

## Related Code Files
- Tạo: `lib/rules/edit/semantic/{semantic-warnings,keyword-warnings,number-jump-warnings,word-warnings}.ts`, `tests/unit/rules-edit/semantic-warnings.test.ts`
- Sửa: `prepare-rule-change.ts` (1 bước cuối), `lib/rules/edit/issue-sentence-keys.ts`, `messages/{vi,en}/rule-issues.json`
- Không đụng: schema, validators cấu trúc

## Implementation Steps
1. Trả lời câu hỏi mở 5 (ngưỡng đặt hằng số có tên trong một file).
2. RED mỗi cảnh báo 1 ca có + 1 ca không; cảnh báo không chặn áp dụng (test apply thành công).
3. Viết từng nhóm hàm; nối vào cuối pipeline.
4. E2E: thêm từ khoá "card" vào dịp → cảnh báo hiện, vẫn lưu được.

## Todo List
- [ ] Ngưỡng
- [ ] 6 cảnh báo + test
- [ ] Nối pipeline + câu vi/en
- [ ] E2E

## Success Criteria
6 cảnh báo đúng; import `rules-seed.json` nguyên trạng ra 0 cảnh báo mới (không ồn); parity xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Cảnh báo ồn, người dùng bỏ qua tất cả | M | M | Kiểm trên seed = 0 cảnh báo; ngưỡng do chủ chọn |
| Chậm khi nhập tệp lớn (chính tả) | L | L | Chỉ chạy trên giá trị thay đổi |

## Rollback
`git revert`; cảnh báo không lưu.

## Security Considerations
Không có.

## Next Steps
14 (tóm tắt nhập hiện số cảnh báo).
