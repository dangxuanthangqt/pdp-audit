# Phase 19 — Gỡ lớp biên dịch cũ (BỊ CHẶN)

> **ĐƯA RA KHỎI PLAN (03/12/2026)** → nợ kỹ thuật. Vẫn bị chặn: plan "Gỡ bỏ Python" chưa tạo, repo `lovepop-pdp-audit` và test parity còn dùng.

## Context Links
- Lớp biên dịch cũ: `lib/rules/standard/compile-{standard-rules,price-rules,naming-rules,description-and-shared,keyed-entries,legacy-file-result}.ts`, schema cũ `lib/rules/schemas-{config,price,naming,description}.ts`
- **Chặn bởi:** plan "Gỡ bỏ Python" (chưa tạo; xem quyết định "Remove Python after cutover": tạo sau phase 09 của plan quy tắc, giữ golden JSON, lưu trữ tài liệu cũ)

## Overview
P4 · 6h · **blocked** · chờ 18 + plan "Gỡ bỏ Python" xong.

## Key Insights
- Lớp biên dịch giữ hình dạng cũ cho bộ kiểm và parity. Còn chạy song song/parity thì không gỡ được.
- Sau khi gỡ, khai báo cài đặt (17–18) đọc thẳng giá trị chuẩn → thêm một khoá bớt thêm 2 chỗ (schema cũ + compile).

## Requirements
1. Bộ kiểm đọc `CheckRules` dựng thẳng từ đơn vị chuẩn qua sổ cài đặt.
2. Xoá các file compile + schema cũ; test parity thay bằng test golden JSON (do plan "Gỡ bỏ Python" quyết định).
3. Kết quả kiểm trên golden data không đổi.

## Related Code Files
- Xoá: các file trên (danh sách cuối cùng chốt khi bắt đầu)
- Sửa: `lib/checks/context.ts`, `lib/rules/build-loaded-rules.ts`

## Todo List
- [ ] Chờ plan "Gỡ bỏ Python"
- [ ] Đường đọc mới + test golden
- [ ] Xoá lớp cũ

## Success Criteria
Kết quả kiểm trên golden = trước khi gỡ (0 dòng khác); thêm khoá giả chỉ đụng ≤ 3 chỗ.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Lệch kết quả kiểm khi đổi đường đọc | M | H | So golden toàn bộ trước khi xoá; revert được |

## Rollback
`git revert` (file xoá trở lại).

## Next Steps
Không.
