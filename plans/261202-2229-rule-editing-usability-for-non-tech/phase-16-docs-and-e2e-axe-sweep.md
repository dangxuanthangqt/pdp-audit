# Phase 16 — Tài liệu + quét E2E/axe

## Context Links
- `pdp-audit-web/docs/{spec,business-rules,design-system.md,dev-setup.md,i18n.md}`, `docs/project-changelog.md` nếu có
- Mọi spec E2E thêm ở các phase đã làm (01–07, 10–12, 14)

## Overview
P3 · 4h · pending · chờ các phase còn trong plan (01–07, 10, 11, 12, 14). Không code tính năng.

**Điều kiện trước (03/12/2026):** cần một bản golden DB hợp lệ (máy hiện tại lệch sha256 → E2E không chạy). Chưa phase nào trong 01–05 chạy E2E; nên chạy E2E của 01–05 **ngay khi có bản golden**, không đợi tới phase này.

## Requirements
1. `docs/spec/06-mo-rong-quy-tac.md`: thêm mục "Lớp dễ dùng" (đích từ kết quả, xem trước, Thử, nghĩa trường, nhãn dễ hiểu, cảnh báo theo nghĩa, hoàn tác nhanh) — chỉ mô tả hành vi có thật.
2. `docs/design-system.md`: mẫu nút ⓘ + popover (hành vi bàn phím, Esc, chạm).
3. Chạy đủ `npm run typecheck && npm run lint && npm test` + `npm run test:e2e` (một Playwright mỗi repo) + `accessibility.spec.ts` (route đụng, popover mở).
4. Vòng xuất → nhập → xuất = 0 thay đổi; parity xanh.
5. Đo hiệu năng xem trước phase 03 (p95 < 1,5 s) và kiểm §9 phase 02 nếu chưa làm.

## Related Code Files
- Sửa: `docs/**` (chỉ các tệp trên)

## Todo List
- [ ] Bản golden hợp lệ + E2E 01–05
- [ ] Spec + design-system
- [ ] Quét đủ + ghi kết quả vào plan.md

## Success Criteria
Mọi cổng xanh; axe 0 serious/critical.

## Risk Assessment
Thấp. Đỏ ngẫu nhiên do phiên khác chạy Playwright → chạy lại spec đơn lẻ trước khi tin.

## Rollback
`git revert` tài liệu.

## Next Steps
Đóng plan. Các phase hoãn (08, 09, 13, 15) và nợ kỹ thuật (17–19) xem `plan.md`.
