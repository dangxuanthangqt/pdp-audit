# Phase 11 — Soi luồng, so bản gốc (V6), cập nhật docs, E2E + axe toàn bộ

## Context Links
- Skill: `references/flows.md` (lối soi luồng), `references/review.md` V6 (so bản gốc), V5 (`so-sanh.html`)
- Ảnh: `visuals/baseline/**` (phase 00), `visuals/after/**` (04–10); tag `ui-before-evon`
- App: `docs/design-system.md`, `DESIGN.md`, `docs/parallel-run-log.md`, `tests/e2e/accessibility.spec.ts`

## Overview
P2 · pending · 8h · chờ 00–10 + phase 04 plan hướng dẫn `261201-2156` (`/guide`) + **i18n 03** (trích chữ các trang, thêm 02/12). Nhìn cả app như Vi dùng: soi luồng nhiều màn, chấm bản mới với bản gốc bằng cùng phép đo, vá chỗ thua, chốt tài liệu và kiểm thử toàn bộ.

## Key Insights
- V6 bắt phải tìm dòng thua (nội dung mất, nhiều mã `P` hơn ở 375, việc chính bị đẩy xuống). Nội dung mất = vi phạm 1:1 → bắt buộc sửa.
- Bản gốc lấy bằng `git worktree add "$TMPDIR/evon-goc" ui-before-evon`, chạy cổng khác, **lần lượt** (không bật hai dev server cùng lúc), cùng `PDP_DATA_DIR` bản chép (chỉ đọc), xong `git worktree remove`.
- `docs/design-system.md` hiện mô tả Montserrat/Fira, "Minimalism & Swiss", "No theme toggle" → phải viết lại phần dáng; **giữ nguyên** mọi hợp đồng hành vi (DataTable, FilterBar, Toast…).

## Requirements
- Luồng soi: (1) Dashboard → collection mở lại → lọc FAIL → review → ghi chú → Done; (2) Sources → tải Odoo → theo job → kết quả; (3) Collection → sản phẩm → kiểm tra ảnh; (4) Season → dịp → sản phẩm; (5) Quy tắc → catalog → lịch sử.
- `accessibility.spec.ts`: thêm mọi route còn thiếu (`/collections`, `/products/<handle>`, `/season`, `/season/<slug>`, `/mismatches`, `/sources`, `/settings`, `/reports`; `/rules*` đã có từ 07 kia), mỗi route một điều kiện "dữ liệu đã hiện" bằng role/tên.

## Architecture
Chỉ đo và tài liệu; sửa (nếu có) đi theo quy trình chung, commit theo route.

## Related Code Files
Sửa: `tests/e2e/accessibility.spec.ts`, `docs/design-system.md`, `DESIGN.md` (mục Luồng nếu skill ghi), `docs/parallel-run-log.md` (một dòng đợt cuối). Sửa nhỏ do V6/soi luồng: đúng file sở hữu của phase trang tương ứng.

## Implementation Steps
1. `/evon:ui-ux soi luồng: <luồng 1>` (rồi 2–5), bắt đầu `http://127.0.0.1:3000/`. Soi không hỏi; sửa thì qua cổng.
2. `/evon:ui-ux so với bản gốc: bản gốc ở tag ui-before-evon, bản mới ở HEAD, các route …` → bảng gốc/mới/bên hơn, `so-sanh.html`. Người dùng chọn dòng sửa (`sửa 1, 2`).
3. Sửa các dòng đã chọn, chụp lại, chấm lại đúng các dòng đó.
4. Mở rộng `accessibility.spec.ts`; viết lại phần dáng của `docs/design-system.md` (bộ mặt, token, font, chỉ chế độ sáng, không dark mode, không nút đổi theme, bản skill đã ghim, lối dựng lại, checklist trước giao theo `references/checklist.md`).
5. Xoá trang tạm: `app/(pages)/design-system/**`, `components/features/design-system/**` (và test/axe nào trỏ tới nó); `grep -rn "design-system" app components tests` chỉ còn đường dẫn token `design-system/pdp-audit`; `/design-system` trả 404. Commit `chore(ui): remove temporary /design-system review page`.
6. Kiểm toàn bộ: `npm run typecheck && npm run lint && npm test`; `T=bui; npm run ${T}ld`; `E2E_PYTHON_DB=<snapshot> npm run test:e2e` (đủ spec).
7. Commit `test(e2e): axe on every page`, `docs(design-system): evon look and tokens, light only`; dòng cuối `parallel-run-log.md`; báo Vi tổng.

## Todo List
- [x] Soi 5 luồng
- [x] `/guide` (plan `261201-2156`): soi luồng 6 "người mới: Hướng dẫn → từng nút bước → đúng trang"; V6/probe như trang khác (`/guide` đã có trong `accessibility.spec.ts`); bản đồ màn khớp route cuối cùng (cả 4 trang `/rules`)
- [x] V6 + sửa dòng thua
- [x] axe mọi route
- [x] `docs/design-system.md` + `DESIGN.md`
- [x] Kiểm toàn bộ + build (02/12: typecheck/lint/test 4500/build/E2E 29 đều 0)
- [ ] Dòng cuối `parallel-run-log.md` (cần một lần so thật, chưa chạy)
- [x] Xoá khối "old class names" trong `app/globals.css` (foreground-muted, foreground-body, border-input, primary-tint, on-primary-tint, link, scrim, font-heading, radius-button, radius-control) và quy tắc `.bg-card *`; cập nhật danh sách trong `compiled-css.test.ts` (reviewer 261201-1743) W5
- [x] Xoá trang tạm `/design-system` cùng `read-design-tokens.ts` (reviewer 261201-1743) S5
- [x] `docs/design-system.md`: DataTable rỗng giữ hàng tiêu đề + một dòng chữ mờ; "Đã sửa" và job "Đang chạy" tông xám; thanh "Mở collection" trong khung, menu trượt dưới `lg`, chuyển động toast/drawer (phase 02–03)

## Kết quả 02/12
Commit `f3d5376` (xoá /design-system), `6d585bf` (sửa dùng chung + bỏ class cũ, gộp a+b vì 6 file dính cả hai), `d70a57f` (axe mọi trang), `35ea0fe` (docs). Sửa 18 dòng V6: 1–6, 8–12, 14–16, 18, 29–31; ảnh `visuals/phase-11/sau-sua/`.
Để sau: dòng 12 ở 375 (chữ gợi ý "Mở collection" cần câu ngắn hơn); dòng 7, 13, 17, 19–27 không chọn; reviewer gợi ý 4–9 (test chặn tên class cũ trong code, gom class disclosure vào `components/ui`, toast ẩn vẫn hết giờ, lề hint panel khi rớt dòng, link plan trong docs); dòng sản phẩm không ghim khi cuộn ngang ở 800px → đã sửa (dòng nguyên khối ghim ô chọn + nội dung theo khung); `styles/tokens.css` lệch file nguồn từ `eca0b66`.

Luồng 6 (02/12): mọi nút bước/bản đồ/sự cố tới đúng trang, bản đồ khớp 17 route; sửa neo dưới thanh trên (`9da2ca0`), Collections trống lần đầu (`23eb1f4`), câu 1b và 429. Ảnh `visuals/phase-11/luong/f6-*.png`.

## Success Criteria
Bảng V6: không dòng "Gốc hơn" chưa xử lý (hoặc người dùng chọn giữ); số mã `P` bản mới ≤ bản gốc ở mọi khổ; axe 0 serious/critical trên mọi route (chỉ light); `npm test`, typecheck, lint, build, toàn bộ E2E exit 0; `docs/design-system.md` không còn nhắc Montserrat/Fira/"No theme toggle"; route `/design-system` trả 404, không còn file trang tạm; `git diff --name-only ui-before-evon..HEAD -- lib/checks lib/rules lib/views app/api worker lib/db` chỉ có file của plan quy tắc (không file nào do plan này).

## Scope Contract
- **Changed**: test axe, docs, sửa nhỏ theo V6.
- **Impacted**: toàn app (nghiệm thu).
- **Will verify**: toàn bộ `npm test` + toàn bộ E2E + build (fail open: cuối plan, mọi thứ chạy).
- **Deliberately skipped**: không gì.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Người chấm cũng là người dựng → nghiêng bản mới | H | M | V6: mỗi ô là số đo/ảnh; bắt dòng "Đã tìm dòng thua ở …" |
| axe ra lỗi tương phản mới | M | M | Chỉnh token nguồn, chạy lại `status-contrast` |
| Hai dev server cùng lúc tranh cổng/DB | L | M | Chạy lần lượt |

## Rollback
`git revert` commit test/docs; sửa V6 revert theo route.

## Security Considerations
Worktree bản gốc ở `$TMPDIR`, xoá sau; không đẩy ảnh có dữ liệu sản phẩm lên chỗ công khai.

## Next Steps
- (plan i18n `261201-1739`): soi luồng có cả nút VI/EN ở khung; E2E đổi ngôn ngữ + axe bản EN nằm ở i18n 04 (spec riêng `locale-switch.spec.ts`), **không** thêm vào `accessibility.spec.ts`. Commit phase này mở khoá i18n 04.
Đóng plan (`status: completed`). Màn hình sửa quy tắc của plan sau cutover dựng thẳng trên design system này.
