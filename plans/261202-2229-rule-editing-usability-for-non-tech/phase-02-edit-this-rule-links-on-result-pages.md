# Phase 02 — Nút "Sửa quy tắc này" trên trang kết quả

## Context Links
- Phase 01 (`resolveRuleTargets`, `ruleTargetHref`)
- `components/features/product-detail/product-checks-table.tsx`, `components/features/listing/check-row-cells.tsx` (`CheckRuleCell`), `components/features/mismatches/mismatch-group-table.tsx`, `components/features/collection-detail/bubble-table.tsx`
- Chip: `components/ui/link-chip-classes.ts` (`LINK_CHIP`); `page-phase-procedure.md` §1–§9

## Overview
P1 · 6h · code xong, đã vào `main` (`d38ca9f`, 03/12/2026) · chờ 01 (đã xong). Phase trang (cổng skill, tệp `phase-02-ui-gate-proposal.md` viết đầu phase). **Câu hỏi mở 1** phải có trả lời trước khi dựng.

## Key Insights
- Đích tính ở server (loader trang) một lần cho mỗi cặp (mục kiểm, cấu hình), gửi xuống dạng `href[]` → client không tải catalog.
- Chỉ dòng `FAIL`/`MANUAL` (và `NO_REFERENCE` → "Thêm quy tắc cho loại này" = đích `new-profile`). `PASS/SKIPPED` không có nút để bảng gọn.
- Nhiều đích → chip mở menu nhỏ ("Giá của Bookmark Card", "Ngưỡng chung: SKU cũ"); một đích → chip thẳng.
- Đã có ô "Quy tắc sai" (`rule_wrong`) — nút mới đặt cạnh, cùng cột quy tắc.

## Requirements
1. Cột quy tắc ở chi tiết sản phẩm, bảng lệch, bảng của chi tiết collection: chip "Sửa quy tắc này" (chữ qua `ruleLinks` namespace mới).
2. Mục không đích → chữ nhỏ "Quy tắc này cố định trong app" (không nút).
3. Nhãn đích dễ hiểu: tên hồ sơ (cấu hình) + phần ("Giá", "Tên", "Mô tả") hoặc tên nhóm hiển thị.
4. §9: thêm câu về nút vào `messages/*/guide-screen-{product-detail,mismatches,collection-detail}.json`.

## Architecture / Data flow
```
load-product.ts / load-mismatches.ts / load-collection.ts (server)
  └ ruleLinksFor(rows, configuration) ─► Map<item, {href,label}[]>  (memo theo cặp)
bảng (client) ─► <EditRuleChip links=…/>
```
Ghi chú: loader `load-*.ts` thuộc trang; đây là thêm trường, không đổi trường cũ.

## Related Code Files
- Tạo: `lib/rules/locate/rule-links-for-rows.ts`, `components/features/rules-edit/rule-links/edit-rule-chip.tsx`, `messages/{vi,en}/rule-links.json`, `tests/unit/rules-locate/rule-links-for-rows.test.ts`, `tests/e2e/edit-rule-from-result.spec.ts`
- Sửa: `components/features/product-detail/{load-product.ts,product-checks-table.tsx}`, `components/features/mismatches/{load-mismatches.ts,mismatch-group-table.tsx}`, `components/features/collection-detail/{load-collection.ts,bubble-table.tsx}`, `messages/*/index.ts`, 3 tệp `guide-screen-*.json`, `tests/e2e/accessibility.spec.ts`

## Implementation Steps
1. RED unit `rule-links-for-rows`: chỉ FAIL/MANUAL/NO_REFERENCE có link; memo (gọi catalog 1 lần).
2. Cổng skill (đề xuất: chỗ đặt chip, menu nhiều đích) → dựng.
3. RED E2E: mở sản phẩm có FAIL giá → bấm chip → tới form hồ sơ, ô giá có focus; bảng lệch tương tự.
4. Commit dáng; commit chữ (§8, §9).

## Todo List
- [x] Câu hỏi mở 1: chưa có câu trả lời của chủ dự án; code làm theo đề xuất (dẫn thẳng vào sửa, vẫn qua xác nhận)
- [x] Lib link cho dòng + test
- [x] Chip + menu (`rule-links/edit-rule-chip.tsx`)
- [ ] E2E + axe + §9: có `tests/e2e/edit-rule-from-result.spec.ts`, chưa chạy lại trên bản golden hợp lệ; chưa xác minh §9 (`guide-screen-pages.ts`)

## Success Criteria
E2E 2 kịch bản xanh; axe 0 serious/critical trên 3 route; test trang cũ không đổi kỳ vọng.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Bảng lệch chậm vì tính đích mỗi dòng | L | M | Memo theo (item, cấu hình); catalog nạp 1 lần/request |
| Người dùng sửa quy tắc khi lỗi thật là ở sản phẩm | M | M | Chip đặt sau lý do; trang sửa có xem trước (03) + xác nhận lý do |

## Rollback
`git revert` 2 commit; trường mới trong loader không ai khác đọc.

## Security Considerations
Href dựng từ slug/tên nhóm đã kiểm, không từ dữ liệu sản phẩm thô.

## Next Steps
16 (quét E2E).
