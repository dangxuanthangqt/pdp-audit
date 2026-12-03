---
title: "Sửa quy tắc dễ hiểu và an toàn cho người không rành kỹ thuật"
description: "Từ kết quả tới đúng ô quy tắc, xem trước trên sản phẩm thật, nút Thử cho 3 nhóm mù, bỏ ô Quyết định, nghĩa từng trường, nhãn dễ hiểu, cảnh báo theo nghĩa, hoàn tác nhanh. Thu gọn 03/12/2026: hoãn tách Cấu hình chung / lối vào theo việc / nhờ AI; khai báo cài đặt chuyển sang nợ kỹ thuật."
status: in-progress
priority: P2
effort: 69h (đã làm 01–05 ≈ 38h; còn ≈ 31h; trước thu gọn 147h)
branch: main
tags: [rules, usability, ui, i18n, preview, guide, ai-bundle]
created: 2026-12-02
work_type: feature
spec_waived: "Lớp dễ dùng trên quy trình sửa quy tắc đã có spec (như 261202-0025); không đổi nghiệp vụ kiểm tra."
relatedPlans: [261202-0025-rule-import-and-editing, 261201-1558-evondevkit-ui-ux-redesign, 261201-1739-i18n-vietnamese-english, 261201-2156-in-app-user-guide, 261201-1055-unified-rule-standard]
blockedBy: []
---

# Sửa quy tắc dễ hiểu và an toàn cho người không rành kỹ thuật

App `pdp-audit-web/` (git root, `main`). Plan 0025 phase 01–08 đã merge (`537ead0`; bảng trạng thái trong plan 0025 cũ). Quy trình ghi giữ nguyên: nháp → khác biệt → tác động → xác nhận có lý do → bộ thay đổi → lịch sử → hoàn tác. Plan này **không đổi dữ liệu đã lưu, định dạng tệp, import/export, nghiệp vụ kiểm tra**; chỉ thêm lớp hiểu/thử/dẫn đường. `blockedBy` theo từng phase (bảng dưới), plan chung để trống.

## Phases

| Phase | Name | Status |
|---|---|---|
| 01 | [Từ kết quả tới quy tắc: bộ tìm đích + mở đúng ô](phase-01-result-to-rule-target-and-field-anchors.md) (P1 · 6h) | code xong, đã vào `main` (`d78e478`); còn chạy E2E |
| 02 | [Nút "Sửa quy tắc này" trên trang kết quả](phase-02-edit-this-rule-links-on-result-pages.md) (P1 · 6h; chờ 01) | code xong, đã vào `main` (`d38ca9f`); câu hỏi mở 1 làm theo đề xuất; còn chạy E2E |
| 03 | [Xem trước trên 5–10 sản phẩm thật khi sửa hồ sơ](phase-03-live-sample-preview-for-profile-edit.md) (P1 · 10h) | code xong, đã vào `main` (`6ea2d6d`); còn chạy E2E + đo hiệu năng |
| 04 | [Nút "Thử" cho dịp lễ, bubble nhập tay, cột Odoo](phase-04-try-it-for-seasons-children-odoo-columns.md) (P1 · 10h) | code xong, đã vào `main` (`396ac46`, `8d6d44a`); còn E2E + xem giao diện bằng mắt |
| 05 | [Bỏ ô "Quyết định" khỏi form (giữ dữ liệu)](phase-05-remove-decision-fields-from-forms.md) (P2 · 6h; chờ 03, 04) | code xong, đã vào `main` (`86eb381`, `7543e48`); còn E2E + xem giao diện bằng mắt |
| 06 | [Nghĩa từng trường + nút ⓘ (dùng nguồn nghĩa của `/guide/rule-file`)](phase-06-field-meaning-single-source.md) (P2 · 8h; chờ 05) | code xong 14 trường chính, đã vào `main` (`9806001`, `0e53f6a`); còn chủ dự án duyệt chữ, "do ai quyết định", E2E, ui-ux |
| 07 | [Nhãn dễ hiểu, "Nâng cao", mặc định "Một giá"](phase-07-plain-labels-advanced-section-defaults.md) ([đề xuất nhãn](phase-07-ui-gate-proposal.md)) (P2 · 8h) | code xong, đã vào `main` (`11017aa`, `e29a932`); còn chủ dự án duyệt chữ (câu hỏi mở 2), E2E, ui-ux |
| 08 | [Tách "Cấu hình chung" về đúng chỗ](phase-08-dissolve-shared-settings-bucket.md) (14h) | **hoãn** (bản nhỏ 1h: nút "Cài đặt" trên `/season`, `/collections` đã làm trên nhánh `usability-phase-08-small`) |
| 09 | [Lối vào theo việc cần làm](phase-09-task-entry-points.md) (5h) | **hoãn** (theo 08) |
| 10 | [Bảng ký hiệu mẫu tên (thu gọn)](phase-10-name-pattern-cheat-sheet-live-match.md) (P3 · 2h; chờ 06, 07) | code xong trên nhánh `usability-phase-10`; còn chủ dự án duyệt chữ, E2E, xem giao diện |
| 11 | [Cảnh báo theo nghĩa: giá, ngưỡng, từ khoá ngắn (thu gọn)](phase-11-semantic-warnings.md) (P3 · 4h; chờ 07) | code xong trên nhánh `usability-phase-11`; còn chủ dự án trả lời câu hỏi mở 5, xem giao diện, E2E |
| 12 | ["Đã lưu · Hoàn tác" ngay sau khi lưu](phase-12-quick-undo-after-save.md) (P3 · 3h; chờ 05) | code xong, đã vào `main` (`33b86dc`); còn E2E (đã viết, chưa chạy) + xem giao diện |
| 13 | [Tải từng phần + "Sao chép cho AI"](phase-13-per-part-download-and-copy-for-ai.md) (8h) | **hoãn** (câu hỏi mở 6) |
| 14 | [Nhập tệp: tóm tắt dễ hiểu (thu gọn; cảnh báo xoá đã có)](phase-14-import-plain-summary-and-removal-warning.md) (P3 · 2h) | code xong, đã vào `main` (`3031542`); còn xem giao diện |
| 15 | [Hướng dẫn "Cách nhờ AI sửa quy tắc"](phase-15-guide-how-to-ask-ai-to-edit-rules.md) (4h) | **hoãn** (theo 13) |
| 16 | [Tài liệu + quét E2E/axe](phase-16-docs-and-e2e-axe-sweep.md) (P3 · 4h; chờ các phase còn lại) | pending · cần bản golden hợp lệ |
| 17 | [Khai báo một nơi cho mỗi cài đặt](phase-17-setting-registry-and-guard-tests.md) (12h) | **ra khỏi plan** → nợ kỹ thuật |
| 18 | [Chuyển dần từng nhóm sang khai báo](phase-18-migrate-groups-to-registry.md) (16h) | **ra khỏi plan** → nợ kỹ thuật |
| 19 | [Gỡ lớp biên dịch cũ](phase-19-remove-legacy-compile-layer.md) (6h) | **ra khỏi plan** → nợ kỹ thuật (vẫn chặn bởi "Gỡ bỏ Python") |

## Thu gọn 03/12/2026
Đánh giá lại phase 06–19 so với code sau khi 01–05 xong (chủ dự án đồng ý):
- **Đã có trong code, plan cũ lỗi thời:** cảnh báo xoá khi nhập tệp `full` (14) — có sẵn ở `confirm-change-dialog.tsx`; bảng nghĩa trường + test gác ở `/guide/rule-file` (06 định tạo nguồn thứ hai → nay dùng lại); `/guide/rule-file` đã vào `main` (chặn "0025 phase 09" của 15 hết).
- **Thu gọn:** 06 (trường chính trước, một nguồn), 10 (chỉ bảng ký hiệu trong popover; xem trước 03 thay cho khớp trực tiếp), 11 (3 cảnh báo; nút Thử 04 thay cho "từ khoá quá rộng"), 14 (chỉ tóm tắt).
- **Hoãn:** 08, 09 (to, rủi ro, câu hỏi mở 4), 13, 15 (chờ quyết định về AI + gửi giá ra ngoài).
- **Ra khỏi plan:** 17–19 (refactor cho dev; 19 vẫn bị chặn).
- **Việc trước mọi phase mới:** có bản golden DB hợp lệ để chạy E2E của 01–05 (chưa phase nào chạy được E2E trên máy hiện tại); đưa 05 vào `main`.

## Đồ thị phụ thuộc (sau thu gọn)
```
01 → 02                 14 (độc lập)
03 ┐
04 ┴→ 05 → 06 ──→ 10 (cũng sau 07)
      │    07 ──→ 11
      └──→ 12
06, 07, 10, 11, 12, 14 → 16
```
Chạy song song ngay: **06, 07** (cùng đụng form `profile/**` → commit nối tiếp, rebase), **12, 14** (file rời nhau).

## Nguyên tắc chung
- Mọi chữ hiển thị qua `messages/{vi,en}` (namespace mới ghi từng phase + 1 dòng `messages/*/index.ts`); không "Python"/"1:1"/".bat"/"cửa sổ đen" trong chữ giao diện; nút trong bảng = chip viền trung tính (`LINK_CHIP`).
- Phase trang theo `plans/261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md` §1–§9: cổng `evon:ui-ux` (tệp `phase-XX-ui-gate-proposal.md` viết ở đầu phase), probe trên **bản chép** dữ liệu dev, không bao giờ trên DB của Vi; §9: đổi route/khối/nút → sửa `guide-screen-pages.ts` + `messages/*/guide-screen-*.json` cùng commit.
- Lô-gic nghiệp vụ RED trước. File code < 200 dòng, tên kebab-case. Mỗi phase một commit (phase trang: commit dáng + commit chữ).
- Kiểm mỗi phase: `npm run typecheck && npm run lint && npm test` + E2E/axe route đụng (`E2E_PYTHON_DB=<golden copy>`, một Playwright mỗi repo; kiểm `git log` trước commit vì phiên khác có thể commit hộ).
- Một nguồn nghĩa trường: `messages/*/guide-rule-file.json` + `components/features/guide-rule-file/field-meaning-keys.ts` (đã có, test gác) — phase 06 mở rộng thêm phần ngắn/ví dụ/nhập sai, dùng cho bảng nghĩa ở `/guide/rule-file` và nút ⓘ. Câu tiếng Việt: chủ dự án tự viết ở `setting-explanations-draft-vi.md` (planner không tạo/ghi đè), duyệt trước khi vào messages.

## Sở hữu file
Chi tiết trong từng phase (mục "Related Code Files"). File chung tuần tự (bên sau rebase, mỗi phase thêm dòng): `messages/{vi,en}/index.ts`, `tests/e2e/accessibility.spec.ts`, `components/features/guide/guide-screen-pages.ts`, `components/features/rules-edit/rules-edit-routes.ts` (01 tạo hàm, 08 đổi đích).

## Ngoài phạm vi
Bộ máy quy tắc chung / DSL, cài đặt do người dùng tự tạo, form sinh tự động từ schema cho mọi thứ, Excel, gọi API AI trong app.

## Kiểm chứng tổng / Done
Từ mỗi FAIL/MANUAL có đích quy tắc → một bấm tới đúng ô; xem trước hồ sơ đổi kết quả trên mẫu thật < 1,5 s; 3 nhóm "0 tác động" đều có Thử ra kết quả thật; các trường chính có đủ 4 phần nghĩa vi+en từ một nguồn (test gác); nhãn đã duyệt; vòng xuất → nhập → xuất vẫn 0 thay đổi; parity + `npm test` không đổi kỳ vọng; E2E 01–16 chạy trên bản golden; axe 0 serious/critical. (Bỏ "`/rules/shared` chỉ còn chuyển hướng" — 08 hoãn.)

## Rollback
`git revert` từng commit phase; không migration, không đổi dữ liệu quy tắc → không cần khôi phục DB. Phase 08 giữ chuyển hướng URL cũ nên revert không gãy dấu trang.

## Câu hỏi mở cho chủ dự án
1. ~~Trang kết quả được phép có nút dẫn vào màn sửa không?~~ Làm theo đề xuất (dẫn thẳng vào sửa) ở phase 02; chưa có xác nhận riêng.
2. Duyệt bộ nhãn dễ hiểu ở [phase-07-ui-gate-proposal.md](phase-07-ui-gate-proposal.md) (giá, `cover_inside`, slug, kiểu giá, ký hiệu mẫu tên). **Chặn phase 07.**
3. ~~Ô "Quyết định"~~ — chủ dự án chọn (b) ngày 03/12/2026: khi áp dụng bản sửa trong app, tự điền `decision` cho mục bị sửa còn thiếu (phase 05).
4. Vị trí mới của tham số kiểm — **hoãn theo phase 08.**
5. Ngưỡng cảnh báo phase 11 (giá/ngưỡng đổi > 50 % hoặc giá = 0; từ khoá ≤ 3 ký tự) có hợp không? Chưa trả lời thì dùng đề xuất.
6. Gói "Sao chép cho AI" có kèm giá không — **hoãn theo phase 13**; cần quyết trước tiên là có muốn quy trình nhờ AI không.
7. (Mới) 3 chỗ ⚠️ trong `setting-explanations-draft-vi.md`: dev đọc code đề xuất câu trả lời ở đầu phase 06, chủ dự án xác nhận.
