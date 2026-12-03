# Phase 04 — Nút "Thử" cho dịp lễ, bubble nhập tay, cột Odoo

## Context Links
- `components/features/rules-edit/shared-units/unit-impact-note.tsx` (`UNITS_OUTSIDE_THE_CHECKS` — tác động luôn 0)
- Mùa vụ: `lib/season/seasons.ts` (`matchesCollection`, `seasonalCollections`)
- Odoo: `lib/sources/{odoo-file,odoo-parse,odoo-rows}.ts` (`newestExport`, `readFirstSheet`, `mapColumns`, `OdooColumnError`), `lib/rules/standard/validate-shared-units.ts` (`REQUIRED_ODOO_FIELDS`)
- Form: `shared-units/{seasons-fields,occasion-row-fields,collection-children-fields,odoo-columns-fields,odoo-columns-warning}.tsx`

## Overview
P1 · 10h · code xong, còn E2E (03/12/2026) · chạy được ngay. Lib + API + nút trong 3 form (phase trang, cổng skill).

## Key Insights
- Ba nhóm này không đi qua kiểm tra → "0 sản phẩm đổi" là mù. Cần câu trả lời theo đúng việc nhóm làm: dịp lễ → **collection nào bị gán**; bubble con → **handle nào không có thật**; cột Odoo → **tệp Odoo mới nhất có đọc được không**.
- `matchesCollection` là hàm thật của trang Mùa vụ → dùng thẳng, không mô phỏng.
- Từ khoá rộng ("card") gán gần như mọi collection → kết quả Thử phải nêu số và các collection đang thuộc dịp khác.
- Thử cột Odoo chỉ đọc **dòng tiêu đề** của tệp mới nhất (không nạp, không ghi).

## Requirements
1. `POST /api/rules/try/seasons` `{ occasion: OccasionConfig, others: OccasionConfig[] }` → `{ matched: [{handle,title}], total, alsoClaimedBy: {handle: occasion[]} }` (giới hạn hiện 50 + tổng).
2. `POST /api/rules/try/collection-children` `{ parents }` → `{ unknownHandles: [{parent,handle}], ok }` (so bảng collection đã quét).
3. `POST /api/rules/try/odoo-columns` `{ columns }` → `{ file: {name, modifiedAt} | null, missingRequired: [field], notFoundHeaders: [{field,header}], ok }`; không có tệp → câu "Chưa có tệp Odoo nào được nạp".
4. Nút "Thử" ở mỗi dịp, ở khối bubble, ở bảng cột Odoo; kết quả hiện ngay dưới; thay câu "0 tác động" của `UnitImpactNote` bằng "Bấm Thử để xem…" cho 3 nhóm.

## Architecture / Data flow
```
form ─► POST /api/rules/try/<unit> ─► lib/rules/try/<unit>.ts (thuần, nhận DbHandle/đường dẫn)
  seasons: collections(db) ─ matchesCollection(occ) ─ đối chiếu others
  children: set(handle trong bảng collections) ─ hiệu
  odoo: newestExport() ─ readFirstSheet(header) ─ mapColumns(header, columns) bắt OdooColumnError
◄─ JSON ─ <TryResult/>
```

## Related Code Files
- Tạo: `lib/rules/try/{try-season-occasion,try-collection-children,try-odoo-columns}.ts`, `app/api/rules/try/[unit]/route.ts`, `components/features/rules-edit/try-it/{try-button,season-try-result,children-try-result,odoo-try-result}.tsx`, `messages/{vi,en}/rules-try.json`, `tests/unit/rules-try/**`, `tests/e2e/rules-try-it.spec.ts`
- Sửa: `shared-units/{occasion-row-fields,collection-children-fields,odoo-columns-fields,unit-impact-note}.tsx` (gắn nút/đổi câu), `messages/*/index.ts`, `guide-screen-rules.json` (§9)
- Không đụng: `lib/season/**`, `lib/sources/**` (chỉ gọi; cần export thêm → commit `fix` riêng 1 dòng)

## Implementation Steps
1. RED unit 3 hàm trên fixture: từ khoá "card" khớp > N collection và báo dịp khác; "valentine" chỉ khớp collection valentine; handle con sai chính tả → trong `unknownHandles`; header Odoo đổi "Internal Reference" → `notFoundHeaders`, thiếu `record_id` → `missingRequired`; không tệp → `file: null`.
2. Route `[unit]` (chỉ 3 tên, khác → 404) + test hợp đồng.
3. Cổng skill → nút + kết quả → E2E 3 kịch bản trên bản chép dữ liệu.

## Todo List
- [x] 3 hàm thử + test RED (`2bce74b`)
- [x] Route + hợp đồng (`2bce74b`)
- [x] UI 3 form + đổi ghi chú tác động (`components/features/rules-edit/try-it/**`; test `tests/unit/rules-edit-ui/try-it.test.ts`, 13 ca, gồm axe)
- [x] §9: khối `seTry` + câu `seImpact` trong `guide-screen-rules.json` (vi/en), `rules-shared-edit-guide-screen.ts`
- [ ] E2E 3 kịch bản + axe trang thật: **chưa chạy**. Máy dev không có bản golden `audit-golden-snapshot.db` (`lovepop-pdp-audit/data/audit.db` có sha256 khác `MANIFEST.json`, bộ E2E từ chối). Chạy trên máy có bản golden và viết `tests/e2e/rules-try-it.spec.ts`.
- [ ] Cổng `evon:ui-ux` không chạy (skill không có trong phiên); dùng lại `Button`, `Panel`, token sẵn có. Cần người xem bằng mắt trên trang thật.

### Lệch kế hoạch
- Nút Thử bấm tay, không tự chạy khi gõ (khác phase 03): ba nhóm đọc bảng collection / tệp Excel, không cần theo từng phím.
- Kết quả cũ được đánh dấu "đã sửa form sau lần thử" thay vì xoá (`use-try-it.ts`).
- Kết quả thêm ngày quét danh sách collection (Risk Assessment dòng 2).

## Success Criteria
Kết quả Thử dịp lễ trùng danh sách trang `/season/<slug>` sau khi áp dụng (test so `seasonalCollections`); E2E 3 kịch bản xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Đọc tệp Excel lớn chậm | M | L | Chỉ đọc sheet đầu, dòng đầu; dùng lại `xlsx-archive-guard` |
| Bảng collection cũ → "handle không có" sai | M | M | Ghi ngày quét gần nhất trong kết quả |
| Người dùng hiểu Thử = đã lưu | L | M | Chữ "Chỉ thử, chưa lưu" cạnh kết quả |

## Rollback
`git revert`; chỉ đọc.

## Security Considerations
Không nhận đường dẫn tệp từ client (luôn `newestExport()` trong `<data>/odoo`); body giới hạn cỡ.

## Next Steps
08 (form chuyển chỗ, nút đi theo), 11 (cảnh báo dùng lại hàm thử dịp lễ).
