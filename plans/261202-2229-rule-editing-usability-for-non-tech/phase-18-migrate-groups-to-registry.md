# Phase 18 — Chuyển dần từng nhóm sang khai báo

> **ĐƯA RA KHỎI PLAN (03/12/2026)** cùng phase 17 → nợ kỹ thuật.

## Context Links
- Phase 17 (`defineSetting`, sổ, test gác); form nhóm `components/features/rules-edit/shared-units/**`, hồ sơ `profile/**`

## Overview
P4 · 16h · pending · chờ 17. Mỗi nhóm **một commit riêng**, không big-bang; giữa các commit app chạy được (nhóm chưa chuyển dùng đường cũ).

## Requirements
1. Thứ tự (dễ → khó): `title-keywords` → `recipients` → `spelling` → `naming` → `odoo-columns` → `collection-children` → `seasons` → trường chính của hồ sơ (giá, mẫu tên, `cover_inside`, `audited`).
2. Mỗi commit: khai báo nhóm, nối form/khác biệt/ⓘ/vùng, xoá mã cũ tương ứng (bản đồ tay, nhãn lặp), test gác phủ thêm nhóm đó.
3. Khi nhóm cuối xong: `setting-help-keys.ts` (06) và `setting-areas.ts` (08) chỉ còn là hàm đọc từ sổ hoặc bị xoá; test gác chạy trên mọi nhóm.

## Related Code Files
- Tạo: `lib/rules/settings/<nhóm>-settings.ts` (mỗi nhóm một file)
- Sửa: form/model của nhóm đang chuyển; `settings-registry.ts`
- Không đụng: dữ liệu, schema lưu trữ, `CURRENT_SCHEMA_VERSION`

## Implementation Steps
Mỗi nhóm: RED test gác (đỏ) → khai báo → nối → xoá cũ → `npm run typecheck && npm run lint && npm test` + E2E của form nhóm → commit.

## Todo List
- [ ] title-keywords · [ ] recipients · [ ] spelling · [ ] naming · [ ] odoo-columns · [ ] collection-children · [ ] seasons · [ ] hồ sơ

## Success Criteria
Test gác phủ 100 % khoá; vòng xuất → nhập → xuất 0 thay đổi sau mỗi commit; không còn bảng tay trùng khai báo (grep).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Nhóm lồng nhiều tầng (`seasons`) khó khai báo | M | M | Để cuối; cho phép widget riêng của nhóm |
| Commit dài vượt 200 dòng/file | M | L | Một file khai báo mỗi nhóm |

## Rollback
`git revert` commit của nhóm đó; nhóm khác không ảnh hưởng.

## Next Steps
19 (khi plan "Gỡ bỏ Python" xong).
