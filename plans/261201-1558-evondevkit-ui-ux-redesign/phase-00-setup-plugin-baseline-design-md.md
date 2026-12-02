# Phase 00 — Chuẩn bị: plugin, WIP theme, dữ liệu dev, ảnh baseline, `DESIGN.md`

## Context Links
- Skill (bản clone để đọc): `/tmp/evkit-probe/repo/skills/ui-ux/{SKILL.md,VERSION}`, `scripts/{audit.sh,probe.mjs,check-update.mjs}`, `references/{review.md (V2–V4),system.md (D10)}`
- App: `docs/design-system.md`, `docs/dev-setup.md` (E2E, `db:migrate-python`), `dropped-theme-toggle-wip.patch` (WIP theme toggle đã bỏ)

## Overview
P2 · pending · 5h. Dựng chỗ đứng đo được trước khi đổi gì: plugin đúng bản, cây test xanh, dữ liệu dev ổn định, ảnh "trước" mọi route, `DESIGN.md` ghi luật tầng 0.

## Key Insights
- Skill đọc `DESIGN.md` ở gốc dự án như luật cao nhất (tầng 0); không có thì khuyên lại từ đầu mỗi phiên → phải viết trước phase 01.
- Probe cần app chạy + dữ liệu thật để đo; ảnh trước/sau chỉ so được khi **cùng dữ liệu** (V6) → một bản chép snapshot golden cố định cho cả plan.
- App chỉ có chế độ sáng (người dùng chốt 01/12): probe không chạy `--dark`; baseline chụp bản sáng.
- WIP theme toggle (từng làm 12 test UI đỏ): **đã bỏ 01/12** theo người dùng ("bỏ luôn theme toggle"): khôi phục `app/layout.tsx`, `nav-sidebar.tsx` về HEAD, xoá `theme-toggle.tsx`, bản dự phòng ở `dropped-theme-toggle-wip.patch`; 18 file / 199 test UI xanh, typecheck sạch. App không có nút đổi theme; nền tối theo cài đặt máy (`prefers-color-scheme`).
- Skill tự báo bản mới (`check-update.mjs`) nhưng không tự cập nhật; cập nhật giữa chừng đổi luật → ghim bản.

## Requirements
- Plugin cài, bản ghi lại; không cập nhật tới hết phase 11 trừ khi người dùng quyết.
- `npm test`, typecheck, lint xanh trên HEAD (không còn WIP theme).
- Ảnh baseline mọi route, light, 375/768/1280/1920 (probe chụp cả 1024/1440).
- `DESIGN.md` < ~40 dòng theo mẫu D10.

## Architecture
Dữ liệu dev: snapshot golden (`source.audit_db` của `tests/fixtures/golden/MANIFEST.json`) → chép → `PDP_DATA_DIR=<dev-ui>` → `db:migrate` + `db:migrate-python --from <bản chép>` → `npm run dev` (127.0.0.1:3000). Probe → `visuals/baseline/<route>/`. Tag `ui-before-evon` = mốc V6 + rollback.

## Related Code Files
- Tạo: `DESIGN.md` (gốc `pdp-audit-web/`).
- Sửa: không (WIP theme đã bỏ).
- Không đụng: `tests/unit/rules/*` đang sửa dở (plan quy tắc), `docs/pdp-check-mechanism.html`, `docs/spec/`.

## Implementation Steps
1. **Người dùng** cài plugin (Claude Code CLI hoặc VS Code: `/` → Manage plugins):
   `/plugin marketplace add evondev/evondevKit` rồi `/plugin install evon@evondevkit`. Đọc `VERSION` trong thư mục plugin đã cài (bản clone hiện là `0.9.3`); ghi bản vào `DESIGN.md` không được (D10 cấm ghi luật skill) → ghi vào báo cáo phase + `docs/design-system.md` ở phase 11. Gọi thử `/evon:ui-ux` một lần để xác nhận skill nạp.
2. WIP theme toggle: **đã bỏ 01/12** theo người dùng ("bỏ luôn theme toggle"): khôi phục `app/layout.tsx`, `nav-sidebar.tsx` về HEAD, xoá `theme-toggle.tsx`, bản dự phòng ở `dropped-theme-toggle-wip.patch`; 18 file / 199 test UI xanh, typecheck sạch. Không làm gì thêm.
3. `npm run typecheck && npm run lint && npm test` xanh. `git tag ui-before-evon`.
4. Dữ liệu dev như Architecture; ghi đường dẫn vào báo cáo phase (không commit).
5. Chạy `bash <skill>/scripts/audit.sh button badge input card table modal empty-state sidebar` ở gốc app; lưu kết quả vào báo cáo phase.
6. Probe baseline mỗi route (chỉ light):
   `node <skill>/scripts/probe.mjs http://127.0.0.1:3000/<route> --sweep --out <plan>/visuals/baseline/<slug>`. Route: `/`, `/collections`, `/collections/holiday-card-packs`, `/products/<một handle trong collection đó>`, `/season`, `/season/<một slug>`, `/mismatches`, `/image-check?collection=holiday-card-packs`, `/sources`, `/settings`, `/reports`, `/rules`. Lưu danh sách `P` "trước" làm số so ở phase 11.
7. Viết `DESIGN.md` (mẫu D10): Sản phẩm (công cụ nội bộ soát PDP lovepop.com; người dùng Vi + lập trình viên; máy tính, ít điện thoại; việc chính: xem lỗi collection, review, ký Done, chạy job); Giao diện (bộ mặt: chốt ở cổng D9 phase 01; màu nhấn: chốt ở cổng D9 phase 01 theo khuyên dùng của skill, token `--color-primary` ở `styles/tokens.css`; nền tối: **không**, chỉ chế độ sáng); Người dùng dặn (dựng lại theo gu skill, không giữ lại gì của theme cũ (không màu nhấn lovepop, không font cũ, logo làm lại theo lối làm logo của skill); tên "PDP Audit" giữ; FAIL dùng token `--status-fail-*` riêng, luôn icon + nhãn; chỉ chế độ sáng, không dark mode, không nút đổi theme; tiếng Việt có dấu, chữ quy tắc/lý do giữ tiếng Anh vì là dữ liệu; nghiệp vụ 1:1, không viết chữ mới; hợp đồng hành vi ở `docs/design-system.md`).
8. Commit `docs: DESIGN.md for the evon ui-ux skill`.

## Todo List
- [x] Skill evon ui-ux 0.9.3 (commit 5a892ce) chép vào `.claude/skills/ui-ux` thay cho plugin (người dùng chọn 01/12)
- [x] Bỏ WIP theme toggle (01/12)
- [x] `npm test` xanh, tag `ui-before-evon` (712ade6)
- [x] Dữ liệu dev: `dev-data/` (golden sha 93c18bac…, migrate OK)
- [x] `audit.sh` + baseline 12 route × light (`visuals/baseline/`, 90 mã P)
- [x] `DESIGN.md`

## Success Criteria
`/evon:ui-ux` gọi được; `npm test` + typecheck + lint exit 0; tag tồn tại; `visuals/baseline/` có 12 thư mục, mỗi thư mục đủ ảnh 375/768/1280/1920 light và báo cáo probe; `DESIGN.md` có dòng "Skill evon:ui-ux đọc file này" và chạy lại `audit.sh` in đúng nội dung ở tầng 0.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Cần lại toggle sau này | L | L | `git apply dropped-theme-toggle-wip.patch` |
| Skill cập nhật giữa plan đổi luật | M | M | Ghim bản; cập nhật chỉ giữa hai phase, chụp lại `/design-system` |
| Snapshot golden không có trên máy | L | H | Chặn phase; hỏi người dùng nguồn snapshot (dev-setup §E2E) |
| Probe chạy lâu (12 route × sweep) | M | L | Chạy nền, mỗi route một lệnh |

## Rollback
Xoá tag; `git revert` hai commit. Ảnh baseline nằm ngoài repo.

## Security Considerations
Không dùng DB thật của Vi; bản chép snapshot nằm ngoài repo (dữ liệu golden không commit, ảnh có dữ liệu sản phẩm để trong thư mục plan, không đẩy lên remote công khai).

## Next Steps
Phase 01.

## Câu hỏi mở
1. ~~WIP theme toggle~~ → đã trả lời 01/12: bỏ.
2. ~~Trang `/design-system`~~ → đã trả lời 01/12: không giao cho Vi; trang tạm cho cổng duyệt 01–03, phase 11 xoá.
