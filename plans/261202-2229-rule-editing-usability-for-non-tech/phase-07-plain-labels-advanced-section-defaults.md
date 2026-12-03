# Phase 07 — Nhãn dễ hiểu, "Nâng cao", mặc định "Một giá", bỏ chữ kiểu cũ

## Context Links
- Nhãn hiện tại: `messages/{vi,en}/rules.json` (`labels.priceMethod`, `labels.coverInside`, `labels.nullPrice`, `labels.priceTable`, `labels.nameKind`), `rules-profile-edit.json`, `rules-shared-edit.json`
- Đề xuất nhãn: [phase-07-ui-gate-proposal.md](phase-07-ui-gate-proposal.md) (bản nháp, chủ dự án duyệt)
- Form: `components/features/rules-edit/profile/{price-method-fields,profile-price-section,profile-general-section,profile-name-section,profile-description-section,price-pair-field}.tsx`

## Overview
P2 · 8h · pending · chờ câu hỏi mở 2 (chủ dự án duyệt nhãn). Phase trang. **Câu hỏi mở 2.**

Đánh giá 03/12/2026: giữ nguyên phạm vi. Không thật sự phụ thuộc 06 (chỉ đổi chữ + khối "Nâng cao"); làm song song với 06 được, nhưng cùng đụng form `profile/**` nên commit nối tiếp nhau (rebase).

## Key Insights
- Nhãn là chữ trong messages (`rules.labels.*`) → đổi nhãn = đổi chữ, mã giá trị (`peer_mode`, `exempt`…) giữ nguyên trong dữ liệu/tệp.
- Nhãn đổi thì trang xem `/rules/*` cũng đổi (cùng khoá) → tốt (một cách gọi), nhưng test/E2E đang tìm theo chữ cũ → sửa spec trong cùng commit chữ.
- Mặc định "Một giá" (`fixed`) khi tạo hồ sơ mới: 36/66 hồ sơ có giá dùng `fixed`.
- "Nâng cao" gập: trường hiếm (đo trên `rules-seed.json`: `cover_inside` ≠ tự xác định chỉ 7/72; `title_variants`, `fixed_by_pack_size`, `card_bouquet_bundles`, `slug`, `notes`) — tự mở khi có giá trị khác mặc định hoặc có lỗi.
- Chữ kiểu cũ cần bỏ: "để trống thì dùng mặc định", phân biệt null/vắng → nói theo hệ quả ("Không bán bản này" / "Chưa xác nhận giá").

## Requirements
1. Đổi nhãn theo bảng đã duyệt (vi + en).
2. Ô giá: bỏ chữ "Kiểu giá" ở từng ô; chọn trạng thái giá trống bằng 3 lựa chọn dễ hiểu (Có giá · Không bán bản này · Chưa xác nhận).
3. Khối "Nâng cao" (`<details>`) trong form hồ sơ; tự mở khi có giá trị/có lỗi; `?field=` (phase 01) trỏ vào trường trong đó → tự mở.
4. Hồ sơ mới: `method` mặc định `fixed`.
5. Quét và thay chữ kiểu cũ trong `rules-profile-edit.json`, `rules-shared-edit.json`.

## Related Code Files
- Sửa: các file form trên, `fields/use-focus-field-from-url.ts` (mở `<details>`), `profile/profile-form-model.ts` (mặc định), `messages/{vi,en}/{rules,rules-profile-edit,rules-shared-edit}.json`, spec E2E dùng nhãn cũ, `guide-screen-rules.json`
- Tạo: `components/features/rules-edit/profile/profile-advanced-section.tsx`, `tests/unit/rules-edit-ui/advanced-section-open.test.ts`

## Implementation Steps
1. Gửi đề xuất nhãn cho chủ dự án; chờ duyệt.
2. RED: `<details>` mở khi có giá trị khác mặc định/lỗi/`?field=` trỏ vào; hồ sơ mới mặc định `fixed`.
3. Dựng khối Nâng cao; đổi ô giá trống.
4. Commit chữ: nhãn vi/en, bỏ chữ kiểu cũ, sửa spec E2E, §9.

## Todo List
- [ ] Duyệt nhãn
- [ ] Khối Nâng cao + test mở
- [ ] Ô giá trống 3 lựa chọn
- [ ] Mặc định "Một giá"
- [ ] Đổi chữ + spec

## Success Criteria
`i18n:scan` sạch; guard chữ cấm xanh; không còn chuỗi "để trống thì dùng mặc định" (grep messages); E2E rules-* xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Nhãn mới hiểu sai nghĩa nghiệp vụ | M | H | Mỗi nhãn kèm ví dụ sản phẩm thật; chủ dự án duyệt |
| Ẩn trường làm người dùng không thấy lỗi | L | M | Tự mở khi lỗi |

## Rollback
`git revert` 2 commit.

## Security Considerations
Không có.

## Next Steps
08, 10, 11.
