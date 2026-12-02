# Phase 16 — Tài liệu + quét E2E/axe

## Context Links
- `pdp-audit-web/docs/{spec,business-rules,design-system.md,dev-setup.md,i18n.md}`, `docs/project-changelog.md` nếu có
- Mọi spec E2E thêm ở 01–15

## Overview
P3 · 4h · pending · chờ 01–15. Không code tính năng.

## Requirements
1. `docs/spec/06-mo-rong-quy-tac.md`: thêm mục "Lớp dễ dùng" (đích từ kết quả, xem trước, Thử, nghĩa trường, chỗ mới của cài đặt, tải một phần, gói AI) — chỉ mô tả hành vi có thật.
2. `docs/design-system.md`: mẫu nút ⓘ + popover (hành vi bàn phím, Esc, chạm).
3. Chạy đủ `npm run typecheck && npm run lint && npm test` + `npm run test:e2e` (một Playwright mỗi repo) + `accessibility.spec.ts` (mọi route mới, popover mở).
4. Vòng xuất → nhập → xuất = 0 thay đổi; parity xanh.

## Related Code Files
- Sửa: `docs/**` (chỉ các tệp trên)

## Todo List
- [ ] Spec + design-system
- [ ] Quét đủ + ghi kết quả vào plan.md

## Success Criteria
Mọi cổng xanh; axe 0 serious/critical.

## Risk Assessment
Thấp. Đỏ ngẫu nhiên do phiên khác chạy Playwright → chạy lại spec đơn lẻ trước khi tin.

## Rollback
`git revert` tài liệu.

## Next Steps
17.
