# Phase 17 — Khai báo một nơi cho mỗi cài đặt + test gác + thí điểm `thresholds`

> **ĐƯA RA KHỎI PLAN (03/12/2026)** → nợ kỹ thuật. Refactor cho dev, người dùng không thấy gì; chỉ đáng làm khi việc thêm cài đặt mới trở nên thường xuyên. Nếu làm: tạo plan riêng; nguồn nghĩa là `guide-rule-file.json` + `field-meaning-keys.ts` (phase 06 không tạo `setting-help-keys.ts`), không có `setting-areas.ts` (08 hoãn).

## Context Links
- Chỗ phải đụng khi thêm một khoá chung (~10 file + ~16 test): `lib/rules/standard/schemas-shared.ts` (`SHARED_UNIT_NAMES`, schema), lớp biên dịch cũ `lib/rules/standard/compile-*.ts`, `lib/checks/context.ts` (`CheckRules`), `components/features/rules-edit/shared-units/{shared-form-model,shared-unit-kits,*-model,*-fields}.ts|tsx`, `rules/catalog/*.yaml` `params`, seed/fixtures, `lib/rules/edit/rule-change-diff.ts`, `lib/rules/schema-upgrades/rule-schema-versions.ts` (`CURRENT_SCHEMA_VERSION`), messages
- Phase 06 (`setting-help-keys`), 08 (`setting-areas`)

## Overview
P4 · 12h · pending · chờ 16. Lib + refactor không đổi hành vi. Không phải bộ máy quy tắc chung.

## Key Insights
- Mục tiêu hẹp: **một khai báo** cho mỗi cài đặt nói nó thuộc đâu, nghĩa ở đâu, ô gì, ai đọc — và test **đỏ** khi thiếu. Không sinh form tự động cho mọi thứ; widget là tên một component có sẵn.
- Danh sách mã của phase 06 và vùng của phase 08 được **nhập vào** khai báo (rồi xoá bản cũ) → không giữ hai nguồn.
- "Cài đặt chết": khai báo mà không có code đọc → test gác so `reader` khai báo với tham chiếu thật (catalog `params` + một danh sách hàm đọc có tên).

## Requirements
1. `defineSetting({ key, unit, belongsTo: { check?: ruleId[], screen?: route }, schema, default, help: <khoá messages>, widget, tryIt?: 'season'|'children'|'odoo'|'sample', readers: string[] })` trong `lib/rules/settings/`.
2. Sổ đăng ký `SETTINGS` (một file mỗi nhóm, < 200 dòng); đọc bởi: form (nhãn/ⓘ/widget), khác biệt (nhãn), bản đồ lỗi → ô, trang xem, hướng dẫn, gói AI, `setting-areas`.
3. Test gác: mỗi khoá trong schema có đúng một khai báo; mỗi khai báo có `belongsTo`, khoá nghĩa vi+en đủ 4 phần, ít nhất một `reader` tồn tại; ngược lại khai báo không có khoá schema → đỏ.
4. Thí điểm nhóm `thresholds`: form, khác biệt, ⓘ, vùng đọc từ khai báo; hành vi và chữ không đổi (test cũ xanh nguyên).

## Architecture / Data flow
```
lib/rules/settings/thresholds-settings.ts ─► SETTINGS
  ├► form (widget, help, data-field)   ├► diff labels   ├► issue → field
  ├► setting-areas (thay bản 08)       ├► help keys (thay bản 06)
  └► guard tests (schema ↔ khai báo ↔ messages ↔ readers)
```

## Related Code Files
- Tạo: `lib/rules/settings/{define-setting,settings-registry,thresholds-settings}.ts`, `tests/unit/rules-settings/settings-guard.test.ts`
- Sửa: `lib/rules/meaning/setting-help-keys.ts` (đọc từ sổ cho `thresholds`), `lib/rules/locate/setting-areas.ts`, `shared-units/{thresholds-model,thresholds-fields}.ts|tsx`
- Không đụng: schema lưu trữ, `CURRENT_SCHEMA_VERSION`, dữ liệu

## Implementation Steps
1. RED test gác chạy trên `thresholds` (đỏ vì chưa có khai báo).
2. Khai báo 3 khoá; nối form/khác biệt/vùng/ⓘ.
3. Test cũ phase 06 plan 0025 + 06/08 plan này xanh không đổi kỳ vọng.
4. Ghi "cách thêm một khoá" (các bước còn lại sau sổ) vào `docs/` — mục tiêu ≤ 4 chỗ.

## Todo List
- [ ] `defineSetting` + sổ
- [ ] Test gác
- [ ] Thí điểm `thresholds`
- [ ] Ghi cách thêm khoá

## Success Criteria
Test gác xanh cho `thresholds`, đỏ khi bỏ `help` hay `belongsTo` (thử tay); thêm một khoá giả trong nhánh thử chỉ đụng ≤ 4 chỗ.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Thành bộ máy chung quá đà | M | M | Giới hạn trường của `defineSetting` ở danh sách trên; không DSL |
| Refactor làm đổi hành vi form | L | M | Test khứ hồi + E2E cũ |

## Rollback
`git revert`; không dữ liệu.

## Security Considerations
Không có.

## Next Steps
18.
