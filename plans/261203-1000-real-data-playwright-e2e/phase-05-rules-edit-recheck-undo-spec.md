# Phase 05 — Quy tắc: sửa → ảnh hưởng → check lại → hoàn tác

Priority P1 · Status done · Effort 3h · Phụ thuộc: phase 03 (phase 04 chỉ vì thứ tự chạy)

## Context links
- `tests/e2e/rules-profile-edit.spec.ts`, `rules-shared-edit.spec.ts`, `rules-live-preview.spec.ts`, `rules-undo-quick.spec.ts`, `rules-undo-history.spec.ts`, `edit-rule-from-result.spec.ts`
- `tests/e2e/support/rules-profile-page.ts`, `rules-shared-page.ts`, `rules-import-files.ts` (`currentRulesText`, `changeSets`, `undoChangeSet`), `rules-import-page.ts` (`awaitImpact`, `IMPACT_DONE`, `IMPACT_SPEC_TIMEOUT_MS`)
- `lib/jobs/job-types.ts` (`CheckPayload`: check lại trên dữ liệu đã lưu, KHÔNG đi mạng), `docs/business-rules/PRICING_RULES.md`, `NAMING_RULES.md`
- Plan liên quan: `plans/261202-0025-rule-import-and-editing/`, `plans/261202-2229-rule-editing-usability-for-non-tech/` (đang làm: giao diện sửa quy tắc có thể còn đổi)

## Overview
Tính năng người dùng ưu tiên nhất cùng với quét. Chứng minh trên quy tắc và sản phẩm thật: một thay đổi quy tắc làm đổi kết quả của đúng sản phẩm bị ảnh hưởng, lịch sử ghi lại, hoàn tác trả kết quả về như trước.

## Key insights
- Job `check` chạy lại kiểm trên dữ liệu đã lưu → không tốn request site; spec này KHÔNG gắn `@network`, chạy được cả khi bị 429 (dùng kết quả cũ của bản sao).
- Không biết trước giá trị quy tắc thật → chọn thay đổi theo hướng chắc chắn đổi kết quả: lấy sản phẩm P có `price` = PASS, sửa giá của loại sản phẩm của P (`odoo_products.configuration` → slug bằng `productTypeSlug`) thành một giá khác hẳn (ví dụ giá hiện tại × 3 hoặc + 100, đúng định dạng form). Implementer đọc `PRICING_RULES.md` + form để chọn trường đúng; nếu giá đến từ Odoo chứ không từ hồ sơ thì chọn trường name (thêm chữ bắt buộc không có trong tên) — quyết định ghi vào đầu spec.

## Requirements
`05-rules-edit-recheck-undo.spec.ts`, một test, các bước:
1. Chọn P trong collection đích: không nằm trong danh sách khoá phase 04 đã đụng, có kết quả kiểm cho trường chọn = PASS, có loại sản phẩm. Ghi `before = { rulesText: currentRulesText(), status: check_results(P, item), lastChangeSet }`.
2. Mở `/rules/product-types/<slug>/edit?field=<item>` (cũng là đích của chip "Sửa quy tắc này", kiểm href trên trang sản phẩm P). Sửa giá trị, mở hộp áp dụng (`openApplyDialog`), chờ ảnh hưởng (`awaitImpact`): khẳng định số "sản phẩm đổi kết quả" ≥ 1 và danh sách có P (xem trước sống). Nhập lý do, áp dụng.
3. `changeSets()` có thêm đúng 1 bộ, `actor`/`reason` khớp; trang lịch sử hiện bộ đó.
4. Gửi job `check` cho collection (nút trên trang nếu có, không thì `apiWrite` POST `/api/jobs` `{type:'check', payload:{handle}}`), chờ `done`. Khẳng định `check_results(P, item).status` != `before.status` và UI trang P hiện trạng thái mới.
5. Hoàn tác qua UI lịch sử (luồng "Hoàn tác" có lý do) → `currentRulesText()` == `before.rulesText`; có bộ thay đổi hoàn tác mới.
6. Check lại lần nữa → `status` == `before.status`; trang P hiện trạng thái cũ.
7. `finally`: nếu bước nào lỗi sau khi áp dụng mà chưa hoàn tác → `undoChangeSet(request, id)` để các spec sau không chạy trên quy tắc bẩn.
- Phụ: trang Odoo values của quy tắc (`rules-odoo-values-and-notes` offline) — một khẳng định nhẹ: danh sách giá trị Odoo của trường cho loại của P không rỗng và chứa giá trị của P (dữ liệu thật). Nếu thêm > 25 dòng thì bỏ, ghi vào "Deliberately skipped".

## Related code files
- Tạo: `tests/e2e-real/05-rules-edit-recheck-undo.spec.ts`, `tests/e2e-real/support/pick-rule-target-product.ts` (chọn P + trường, trả lý do khi không có).
- Dùng lại: các helper rules ở `tests/e2e/support/` (import, không sửa).

## Implementation steps
1. Đọc spec offline rules-profile-edit + undo-quick, lấy luồng UI và helper.
2. Đọc `PRICING_RULES.md` và form hồ sơ; chốt trường sửa (giá hay tên) và cách tạo giá trị "chắc chắn khác".
3. Viết `pick-rule-target-product.ts`; không có P → `test.skip` với lý do (kèm gợi ý `E2E_REAL_COLLECTIONS`).
4. Viết spec; timeout `IMPACT_SPEC_TIMEOUT_MS + 2 × JOB_TIMEOUT_MS`.
5. Chạy hai lần; lần thử tay: bỏ bước hoàn tác → bước 6 phải đỏ (chứng minh spec bắt được).

## Todo
- [x] Chốt trường quy tắc + cách đổi giá trị
- [x] Chọn P động
- [x] Sửa + xem trước ảnh hưởng chứa P
- [x] Check lại → trạng thái đổi
- [x] Hoàn tác → quy tắc + trạng thái trả lại
- [x] `finally` dọn quy tắc
- [x] Chạy xanh, thử đỏ một lần (xanh hai lần: lần 2 gộp vào phase 06)

## Success criteria
- Spec đỏ nếu: áp dụng không ghi bộ thay đổi; check lại không đổi kết quả; hoàn tác không trả đúng văn bản quy tắc hoặc trạng thái.
- Không đi mạng site (egress log chỉ có loopback trong test này).

## Risk assessment
| Rủi ro | Khả năng / Ảnh hưởng | Đối phó |
|---|---|---|
| UI sửa quy tắc đổi theo plan 261202-2229 đang làm | Trung bình / Trung bình | Dùng helper chung của bộ offline: một chỗ sửa cho cả hai bộ |
| Giá trị mới vẫn PASS do quy tắc khác bù (ngưỡng chung) | Thấp / Trung bình | Kiểm ở bước xem trước: P phải có trong danh sách đổi; không có → đổi cách chọn trường (bước 2) |
| Job rules-impact chậm trên CSDL thật lớn | Trung bình / Thấp | Timeout rộng; ghi thời gian vào attachment |
| Spec lỗi giữa chừng để quy tắc bẩn | Thấp / Thấp | `finally` hoàn tác; bản sao tạm nên không lan sang dữ liệu thật |

## Security
Chỉ ghi bản sao. Thao tác quy tắc đi qua route có `rejectCrossSite` như người dùng thật; không gọi API vượt quyền.

## Next steps
Phase 06.

## Ghi chú khi làm xong
- Làm: `05-rules-edit-recheck-undo.spec.ts`, `support/pick-rule-target-product.ts`, `support/real-rules-impact.ts`. Dùng lại helper của bộ offline (`rules-profile-page`, `rules-import-files`, `rules-undo-files`, `test-database`).
- Chọn động: sản phẩm có giá PASS, không bản quyền (`License: none`), không biến thể tên, hồ sơ có `price.method=fixed` và `non_license` là số. Đổi `non_license` về $1 → chắc chắn FAIL (giá bán > giá kỳ vọng). Phải quét ở spec 02 trước (CSDL sống chưa có sản phẩm hợp); chưa quét → skip có lý do.
- Luồng chạy thật: sửa → xem trước ảnh hưởng (~5 giây, ≥1 sản phẩm) → lý do → áp dụng → đúng 1 bộ thay đổi + trang Lịch sử → check lại: giá FAIL, trang sản phẩm có chip sửa quy tắc → hoàn tác từ Lịch sử (bộ `undo:<id>`, văn bản quy tắc trả đúng từng byte) → check lại: dòng giá == trước khi sửa. `finally` trả quy tắc.
- Lỗi gặp: chip "Sửa quy tắc này" xuất hiện 2 lần trên trang (dòng Price và Odoo original price) → strict mode; spec nay kiểm cả hai cùng href.
- Sai khác so với plan: bỏ kiểm "giá trị Odoo"; "P có trong danh sách ảnh hưởng" thay bằng số sản phẩm đổi ≥ 1 (danh sách không nằm trên màn hình xem trước).
- Chạy thật: full suite 9/9 xanh (2.6 phút). Thử đỏ: bỏ bước hoàn tác → bước 5 đỏ đúng chỗ (`FAIL`/`$1` thay vì `PASS`/`$17`). Chỉ có 1 lần full xanh sau khi sửa chip; lần hai để phase 06 (tránh thêm ~100 request tới lovepop.com).
