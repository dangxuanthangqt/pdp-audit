# Phase 11 — Cảnh báo theo nghĩa (không chặn, thu gọn)

## Context Links
- Kiểm hiện có: `lib/rules/edit/prepare-rule-change.ts` (đã trả `warnings`), `lib/rules/standard/issue-severity.ts` (đã có mức `warning`), `components/features/rules-edit/review/{issue-list,issue-row}.tsx`
- Nút Thử dịp lễ phase 04 `lib/rules/try/try-season-occasion.ts`

## Overview
P3 · 4h · **code xong trên nhánh `usability-phase-11` (03/12/2026)**; còn chủ dự án trả lời câu hỏi mở 5 (đang dùng đề xuất), xem giao diện, E2E. Lib RED trước + hiện trong khối lỗi có sẵn. **Câu hỏi mở 5** (ngưỡng; chưa trả lời thì dùng đề xuất, đặt thành hằng số có tên trong một file).

**Thu gọn 03/12/2026:** giữ 3 cảnh báo rẻ, rõ ích (giá, ngưỡng, từ khoá quá ngắn). Bỏ:
- `SEMANTIC_KEYWORD_BROAD` — nút Thử của phase 04 đã cho thấy từ khoá khớp những collection nào trước khi lưu.
- `SEMANTIC_WORD_LOOKS_MISSPELLED` — cần từ điển + khoảng cách chữ, phức tạp, dễ ồn.
- `SEMANTIC_PATTERN_MATCHES_NONE` — phụ thuộc API khớp của phase 10 đã bỏ; xem trước phase 03 thay thế.

## Key Insights
- Hiện chỉ kiểm kiểu/cấu trúc. Lỗi hay gặp của người không rành kỹ thuật là **giá trị hợp lệ nhưng vô lý** (gõ thừa/thiếu số 0).
- Cảnh báo không chặn → trả trong mảng issue với `severity: 'warning'` và mã riêng `SEMANTIC_*` → khối lỗi, khác biệt, xác nhận đã biết hiện mức cảnh báo; không đổi đường ghi.
- Một bước cuối `semanticWarnings(base, next)` gọi sau kiểm cấu trúc, chỉ khi không có lỗi chặn. Nhập tệp cũng nhận cảnh báo (cùng pipeline).

## Requirements
Cảnh báo (vi/en qua `ruleIssues.*`):
1. `SEMANTIC_PRICE_JUMP`: giá đổi > 50 % so với cũ, hoặc giá = 0.
2. `SEMANTIC_THRESHOLD_JUMP`: ngưỡng số (`thresholds.*`) đổi > 50 % so với giá trị cũ.
3. `SEMANTIC_KEYWORD_SHORT`: từ khoá dịp lễ / từ khoá tên mới thêm ≤ 3 ký tự.

## Related Code Files
- Tạo: `lib/rules/edit/semantic/{semantic-warnings,semantic-thresholds}.ts`, `tests/unit/rules-edit/semantic-warnings.test.ts`
- Sửa: `prepare-rule-change.ts` (1 bước cuối), `lib/rules/edit/issue-sentence-keys.ts`, `messages/{vi,en}/rule-issues.json`
- Không đụng: schema, validators cấu trúc

## Implementation Steps
1. Chốt ngưỡng (câu hỏi mở 5 hoặc đề xuất).
2. RED mỗi cảnh báo 1 ca có + 1 ca không; cảnh báo không chặn áp dụng (test apply thành công).
3. Viết hàm; nối vào cuối pipeline; câu vi/en.

## Todo List
- [x] Ngưỡng: đề xuất (giá và số trong `thresholds.*` đổi > 50 %; từ khoá ≤ 3 ký tự) đặt thành hằng số có tên ở `lib/rules/edit/semantic/semantic-thresholds.ts`
- [x] 3 cảnh báo + test (`tests/unit/rules-edit/semantic-warnings.test.ts`: mỗi cảnh báo 1 ca có + 1 ca không; không chặn; nhập `rules-seed.json` nguyên trạng ra 0 cảnh báo mới)
- [x] Nối pipeline (bước (f) cuối `prepare-rule-change.ts`, chỉ khi không có lỗi chặn) + câu vi/en (`ruleIssues.SEMANTIC_*`) + mức `warning` trong `ISSUE_SEVERITY`
- [x] Giao diện: cảnh báo hiện bằng lời, không khoá nút "Xem thay đổi" (`tests/unit/rules-edit-ui/semantic-warning-shown.test.ts`)
- [ ] Chủ dự án trả lời câu hỏi mở 5 (ngưỡng); xem giao diện bằng mắt; E2E

## Cách làm (khác kế hoạch ở chỗ nào)
- Hàm `semanticWarnings(diff)` chạy trên **khác biệt** (`diffRuleModels`), không trên toàn bộ quy tắc: chỉ giá trị đổi mới bị xét, nên quy tắc không ai sửa không bao giờ ra cảnh báo (đúng "chỉ cảnh báo trên giá trị thay đổi").
- Giá: lá có đuôi `non_license` / `license` / `old` / `new` dưới `price.`; giá mới là số, hoặc cặp `{old,new}` so từng phần. Giá thành `not-sold` / `unknown` hay bị xoá thì không cảnh báo (người dùng chủ ý).
- Từ khoá: chỉ từ **mới thêm** vào `occasions[].keywords` / `exclude_keywords`, `title_edge_cases[].keyword`, `price.title_variants[].keyword`.
- Chuyển lại giá cũ bằng "Hoàn tác" cũng có thể ra cảnh báo nếu đổi > 50 % (chấp nhận).
- Phần tử đổi khoá (gói đổi cỡ, dịp lễ đổi tên) trong khác biệt là "một phần tử bị xoá + một phần tử mới": từ khoá cũ của nó không bị coi là mới; giá của phần tử mới chỉ bị xét "= 0" (không so với giá cũ của phần tử đã xoá).
- Từ khoá viết dạng `{ value, decision }` được tính như chữ thường.
- **Khoảng trống đã biết** (chấp nhận, không chặn gì): khi cả danh sách đổi thứ tự hoặc có khoá lặp, khác biệt chỉ có MỘT lá cho cả danh sách nên từ khoá mới thêm cùng lúc có thể bị sót; `old_sku_max` đổi về 0 và ngưỡng mới thêm chưa có giá trị cũ thì không cảnh báo; câu cảnh báo không nêu số/chữ cụ thể (dòng kỹ thuật bên dưới có).

## Success Criteria
3 cảnh báo đúng; nhập `rules-seed.json` nguyên trạng ra 0 cảnh báo mới (không ồn); parity xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Cảnh báo ồn, người dùng bỏ qua tất cả | M | M | Kiểm trên seed = 0 cảnh báo; chỉ cảnh báo trên giá trị thay đổi |

## Rollback
`git revert`; cảnh báo không lưu.

## Security Considerations
Không có.

## Next Steps
16.
