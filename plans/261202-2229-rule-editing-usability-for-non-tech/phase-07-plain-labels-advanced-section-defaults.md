# Phase 07 — Nhãn dễ hiểu, "Nâng cao", mặc định "Một giá", bỏ chữ kiểu cũ

## Context Links
- Nhãn hiện tại: `messages/{vi,en}/rules.json` (`labels.priceMethod`, `labels.coverInside`, `labels.nullPrice`, `labels.priceTable`, `labels.nameKind`), `rules-profile-edit.json`, `rules-shared-edit.json`
- Đề xuất nhãn: [phase-07-ui-gate-proposal.md](phase-07-ui-gate-proposal.md) (bản nháp, chủ dự án duyệt)
- Form: `components/features/rules-edit/profile/{price-method-fields,profile-price-section,profile-general-section,profile-name-section,profile-description-section,price-pair-field}.tsx`

## Overview
P2 · 8h · **code xong trên nhánh `usability-phase-07` (03/12/2026)** · còn chủ dự án duyệt chữ (câu hỏi mở 2), E2E, ui-ux.

Đánh giá 03/12/2026: giữ nguyên phạm vi. Không thật sự phụ thuộc 06 (chỉ đổi chữ + khối "Nâng cao").

## Key Insights
- Nhãn là chữ trong messages (`rules.labels.*`) → đổi nhãn = đổi chữ, mã giá trị (`peer_mode`, `exempt`…) giữ nguyên trong dữ liệu/tệp.
- Nhãn đổi thì trang xem `/rules/*` và chữ in đậm trong `/guide/*` cũng đổi (cùng khoá); guard `guide-bold-names-match-ui` giữ chúng khớp nhau.
- Mặc định "Một giá" (`fixed`) khi tạo hồ sơ mới: 36/66 hồ sơ có giá dùng `fixed`.
- "Nâng cao" gập: trường hiếm (`cover_inside` ≠ tự xác định chỉ 7/72; `title_variants`, `manual_prices`, `fixed_by_pack_size`, `card_bouquet_bundles`, `notes`) — tự mở khi có giá trị khác mặc định hoặc có lỗi.
- `slug` không phải trường nhập, chỉ là chữ ("Mã trong đường dẫn: …") nên không vào "Nâng cao".

## Requirements
1. Đổi nhãn (vi + en). ✔
2. Ô giá: bỏ chữ "Kiểu giá" ở từng ô. ✔ (xem "Khác bản nháp")
3. Khối "Nâng cao" (`<details>`): tự mở khi có giá trị / có lỗi / `?field=` trỏ vào. ✔
4. Hồ sơ mới: `method` mặc định `fixed`. ✔
5. Quét chữ "để trống thì dùng mặc định" trong form. ✔ (trang `/guide/rule-file` giữ chữ "mức mặc định" vì đó là hướng dẫn cho người sửa tệp)

## Đã làm
- Nhãn mới trong `rules.json`, `rules-profile-edit.json`, `rules-shared-edit.json`, `guide-rule-file.json`, `guide-screen-rules.json` (vi + en).
- `fields/advanced-details.tsx` (`AdvancedDetails`: `<details>` có điều khiển; mở lúc đầu nếu có giá trị khác mặc định; mở khi lỗi xuất hiện bên trong; đóng tay thì không bị ép mở lại) + `useHasIssueUnder` trong `field-context.tsx`.
- `profile/profile-advanced-section.tsx`: Cover/Inside + ghi chú. Trong ô giá: `title_variants`, `manual_prices` (`fixed`), `fixed_by_pack_size` (`peer_mode`), `card_bouquet_bundles` (`pack`).
- `profile-form-model.ts`: `blankForm` có `method: 'fixed'`.
- Test `tests/unit/rules-edit-ui/advanced-section-open.test.ts`; sửa test/E2E tìm theo chữ cũ.

## Khác bản nháp (đã chọn vì bản nháp không khớp code)
- `nesting` = "Thiệp lồng: vài giá được chấp nhận" (code là danh sách giá bản thường được chấp nhận + một giá bản quyền, không phải "theo số lớp").
- `auto` = "Tự động (thẻ đơn cần Cover / Inside)" (loại khác bị bỏ qua).
- `front` = "Chỉ cần dòng Front" (thay Cover/Inside, không phải "thêm").
- Giữ cả 5 kiểu giá (`Không khai`, `Theo tuổi SKU` là giá trị thật); chỉ bỏ nhãn "Kiểu giá" hiển thị (còn `aria-label` cho người dùng đọc màn hình) và đổi `kindNumber` thành "Có giá" → chưa làm đúng "3 lựa chọn" như yêu cầu 2 ghi.
- Dịch hết "Pack"/"Wreath"; giữ dòng 5 dài.

## Chưa làm
- Chủ dự án duyệt chữ (câu hỏi mở 2).
- E2E (golden DB đang không hợp lệ); cổng `evon:ui-ux`.
- `guide-rule-file.json` dòng 146–148 vẫn nói "mức mặc định" (chữ cho người sửa tệp).

## Success Criteria
`i18n:scan` không thêm lỗi mới (còn `lib/ui/search-normalize.ts:7` có sẵn); guard chữ in đậm xanh; không còn "để trống thì dùng mặc định" trong form; test `advanced-section-open` xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Nhãn mới hiểu sai nghĩa nghiệp vụ | M | H | Chủ dự án duyệt |
| Ẩn trường làm người dùng không thấy lỗi | L | M | Tự mở khi lỗi (có test) |

## Rollback
`git revert` commit phase 07.

## Security Considerations
Không có.

## Next Steps
10, 11.
