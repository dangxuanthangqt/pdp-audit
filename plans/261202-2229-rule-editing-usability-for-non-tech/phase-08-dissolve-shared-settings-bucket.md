# Phase 08 — Tách "Cấu hình chung" về đúng chỗ

> **HOÃN (03/12/2026).** To (14h), nhiều rủi ro (đổi route, chuyển hướng, hướng dẫn), câu hỏi mở 4 chưa trả lời; giá trị cho người dùng chưa rõ bằng 06/07. Nội dung dưới đây giữ để tham khảo khi mở lại.
>
> **Bản nhỏ đã làm trên nhánh `usability-phase-08-small` (03/12/2026):** nút "Sửa mùa vụ" ở đầu `/season` (→ `/rules/shared/seasons/edit`) và "Sửa bubble nhập tay" ở đầu `/collections` (→ `/rules/shared/collection-children/edit`); không dùng chữ "Cài đặt" trơn vì đã là mục thanh bên của trang chỉ xem khác (reviewer), không đổi route, không chuyển hướng. Code: `components/features/rules-edit/shared-settings-link.tsx`, khoá `rulesSharedEdit.entry.screenSettings.*`, dòng điều khiển trong hướng dẫn `/guide/season` và `/guide/collections`, test `tests/unit/rules-edit-ui/shared-settings-link.test.ts`. Chưa làm: trang theo vùng `/rules/checks/*`, `keys` lọc, chuyển hướng 308, nút trên `/settings` cho cột Odoo. Nút Thử (04) chưa đi theo. E2E và xem giao diện bằng mắt: chưa.

## Context Links
- Trang xem + sửa hiện tại: `app/(pages)/rules/shared/page.tsx`, `app/(pages)/rules/shared/[unit]/edit/page.tsx`, `components/features/rules-edit/shared-units/{shared-unit-editor,shared-unit-kits,load-shared-unit-edit}.ts|tsx`, `components/features/rules-reports/shared-unit-section.tsx`
- Đích mới: `app/(pages)/season/page.tsx`, `app/(pages)/collections/page.tsx`, `app/(pages)/settings/page.tsx` + `components/features/settings/settings-view.tsx`
- Catalog `params` (để biết tham số nào thuộc vùng kiểm nào); hướng dẫn: `components/features/guide/guide-screen-pages.ts`, `tests/unit/ui/guide-screens-coverage.test.ts`, `messages/*/guide-screen-rules.json`

## Overview
P2 · 14h · pending · chờ 07. Phase trang lớn (2 commit dáng + 1 commit chữ có thể tách theo đích). **Câu hỏi mở 4.**

## Key Insights
- "Cấu hình chung" = 8 tệp YAML cũ gộp lại, trộn 3 loại: **tham số kiểm** (thresholds, title-keywords, naming, spelling, recipients), **dữ liệu Mùa vụ/bubble** (seasons, collection-children), **cấu hình nạp dữ liệu** (odoo-columns).
- Chỉ đổi **chỗ đặt trên giao diện**; tên đơn vị (`shared/<tên>`), dữ liệu, tệp, API nháp, lịch sử giữ nguyên.
- Trình sửa nhóm có sẵn (`SharedUnitEditor`) dùng lại nguyên; thêm tuỳ chọn `keys` để trang theo vùng chỉ hiện khoá liên quan (vd. vùng Mô tả chỉ thấy `thresholds.min_paragraph_words`) — giá trị gửi đi vẫn là cả nhóm với khoá khác giữ nguyên.
- Vùng của mỗi khoá suy từ catalog `params` (không bảng tay); khoá dùng ở nhiều vùng (`old_sku_max`: giá + mô tả) hiện ở cả hai, ghi "Dùng chung cho Giá và Mô tả".

## Requirements
1. Trang "Cài đặt kiểm tra" `/rules/checks/[area]` (`price` · `name` · `description`): mỗi trang liệt kê khoá chung mà các quy tắc vùng đó đọc, mở trình sửa với `keys` lọc; link từ `/rules/catalog` (mỗi quy tắc → khoá nó dùng).
2. Mùa vụ: `/season/settings` (sửa `seasons`), Collections: `/collections/settings` (sửa `collection-children`), nút "Cài đặt" trên `/season` và `/collections`; nút Thử (04) đi theo.
3. Cột Odoo: `/settings/advanced/odoo-columns`, khối "Nâng cao" trên `/settings` (gập).
4. URL cũ `/rules/shared` và `/rules/shared/<tên>/edit` chuyển hướng 308 tới chỗ mới (giữ `?field=`); `sharedUnitEditHref` + `ruleTargetHref` (01) trả đường mới.
5. `/rules` bỏ ô "Cấu hình chung", thêm 3 ô dẫn mới; `guide-screen-pages.ts` thêm route mới vào đúng màn (season, collections, settings, rules); coverage test xanh; `guide-screen-*.json` sửa cùng commit.

## Architecture / Data flow
```
catalog params ─► settingAreas(): { thresholds.old_sku_max: [price, description], … }
/rules/checks/[area] ─► loadSharedUnitEdit(unit) ─► SharedUnitEditor(unit, keys=khoá của vùng)
/season/settings ─► SharedUnitEditor('seasons')   /collections/settings ─► ('collection-children')
/settings/advanced/odoo-columns ─► ('odoo-columns')
/rules/shared/** ─► redirect (next.config hoặc page redirect)
```

## Related Code Files
- Tạo: `lib/rules/locate/setting-areas.ts` (+test), `app/(pages)/rules/checks/[area]/page.tsx`, `app/(pages)/season/settings/page.tsx`, `app/(pages)/collections/settings/page.tsx`, `app/(pages)/settings/advanced/odoo-columns/page.tsx`, `components/features/rules-edit/shared-units/shared-unit-keys-filter.ts`, `tests/e2e/rules-settings-moved.spec.ts`
- Sửa: `shared-unit-editor.tsx` (prop `keys`), `rules-edit-routes.ts`, `app/(pages)/rules/shared/page.tsx` + `[unit]/edit/page.tsx` (thành chuyển hướng), `app/(pages)/rules/page.tsx`, `components/features/rules-edit/rules-entry-actions.tsx`, nút trên `season`/`collections`/`settings-view.tsx`, `guide-screen-pages.ts`, `messages/*/guide-screen-{rules,season,collections,settings}.json`, `messages/{vi,en}/rules-shared-edit.json`, spec E2E `rules-shared-edit*`, `accessibility.spec.ts`
- Không đụng: `lib/rules/standard/**`, `app/api/rules/**`

## Implementation Steps
1. Trả lời câu hỏi mở 4; cổng skill (sơ đồ chỗ mới).
2. RED `setting-areas` từ catalog thật: mọi khoá của 5 nhóm tham số kiểm thuộc ≥ 1 vùng; khoá không ai đọc → test đỏ (báo khoá chết, ghi vào phase 17).
3. RED: `keys` lọc chỉ hiện khoá chọn, giá trị gửi giữ khoá khác.
4. Dựng trang mới; chuyển hướng; sửa route + hướng dẫn.
5. E2E: URL cũ → chỗ mới; sửa `min_paragraph_words` từ trang Mô tả → lịch sử ghi `shared/thresholds`; coverage test.

## Todo List
- [ ] Câu hỏi mở 4 + cổng
- [ ] `setting-areas` + test khoá chết
- [ ] `keys` lọc
- [ ] 4 trang mới + chuyển hướng
- [ ] Hướng dẫn + coverage + E2E

## Success Criteria
`/rules/shared*` chỉ còn chuyển hướng; mọi khoá sửa được từ đúng một chỗ theo vùng; vòng xuất → nhập → xuất 0 thay đổi; coverage + axe xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Lọc `keys` làm mất khoá khác khi lưu | M | H | Test giá trị gửi đi = gốc + khoá sửa |
| Dấu trang/hướng dẫn cũ gãy | M | M | Chuyển hướng 308 + coverage test |
| Đụng file trang Mùa vụ/Collections của plan khác | M | M | Chỉ thêm 1 nút; kiểm `git log` trước khi bắt đầu |

## Rollback
`git revert`; vì có chuyển hướng, revert trả về trang cũ mà không gãy link.

## Security Considerations
`[area]` chỉ nhận 3 giá trị (khác → 404).

## Next Steps
09, 13.
