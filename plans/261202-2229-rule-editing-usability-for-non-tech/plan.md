---
title: "Sửa quy tắc dễ hiểu và an toàn cho người không rành kỹ thuật"
description: "Từ kết quả tới đúng ô quy tắc, xem trước trên sản phẩm thật, nút Thử cho 3 nhóm mù, nghĩa từng trường, nhãn dễ hiểu, tách Cấu hình chung, lối vào theo việc, tải từng phần, nhờ AI sửa; sau cùng là khai báo một nơi cho mỗi cài đặt."
status: pending
priority: P2
effort: 147h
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
| 05 | [Bỏ ô "Quyết định" khỏi form (giữ dữ liệu)](phase-05-remove-decision-fields-from-forms.md) (P2 · 6h; chờ 03, 04) | code xong, commit `86eb381` trên nhánh `usability-phase-05` (chưa vào `main`); còn E2E + xem giao diện bằng mắt |
| 06 | [Nghĩa từng trường: một nguồn dùng chung + nút ⓘ tại chỗ](phase-06-field-meaning-single-source.md) (P2 · 10h; chờ 05) | pending |
| 07 | [Nhãn dễ hiểu, "Nâng cao", mặc định "Một giá"](phase-07-plain-labels-advanced-section-defaults.md) ([đề xuất nhãn](phase-07-ui-gate-proposal.md)) (P2 · 8h; chờ 06) | pending |
| 08 | [Tách "Cấu hình chung" về đúng chỗ](phase-08-dissolve-shared-settings-bucket.md) (P2 · 14h; chờ 07) | pending |
| 09 | [Lối vào theo việc cần làm](phase-09-task-entry-points.md) (P3 · 5h; chờ 01, 08) | pending |
| 10 | [Bảng ký hiệu mẫu tên + khớp tên thật](phase-10-name-pattern-cheat-sheet-live-match.md) (P3 · 6h; chờ 03, 07) | pending |
| 11 | [Cảnh báo theo nghĩa (không chặn)](phase-11-semantic-warnings.md) (P3 · 8h; chờ 04, 07) | pending |
| 12 | ["Đã lưu · Hoàn tác" ngay sau khi lưu](phase-12-quick-undo-after-save.md) (P3 · 3h; chờ 05) | pending |
| 13 | [Tải từng phần + "Sao chép cho AI"](phase-13-per-part-download-and-copy-for-ai.md) (P3 · 8h; chờ 06, 08) | pending |
| 14 | [Nhập tệp: tóm tắt dễ hiểu + cảnh báo xoá](phase-14-import-plain-summary-and-removal-warning.md) (P3 · 5h) | pending |
| 15 | [Hướng dẫn "Cách nhờ AI sửa quy tắc"](phase-15-guide-how-to-ask-ai-to-edit-rules.md) (P3 · 4h; chờ 13, **0025 phase 09**) | pending |
| 16 | [Tài liệu + quét E2E/axe](phase-16-docs-and-e2e-axe-sweep.md) (P3 · 4h; chờ 01–15) | pending |
| 17 | [Khai báo một nơi cho mỗi cài đặt + test gác + thí điểm](phase-17-setting-registry-and-guard-tests.md) (P4 · 12h; chờ 16) | pending |
| 18 | [Chuyển dần từng nhóm sang khai báo](phase-18-migrate-groups-to-registry.md) (P4 · 16h; chờ 17) | pending |
| 19 | [Gỡ lớp biên dịch cũ](phase-19-remove-legacy-compile-layer.md) (P4 · 6h; chờ 18, **plan "Gỡ bỏ Python" (chưa tạo)**) | pending |

## Đồ thị phụ thuộc
```
01 → 02 ─────────────┐            14 (độc lập)
03 ┐                 │
04 ┴→ 05 → 06 → 07 → 08 → 09      12 (sau 05)
          │     ├→ 10 (cũng sau 03)
          │     └→ 11 (cũng sau 04)
          └────────→ 13 (sau 06+08) → 15 (+0025/09)
01–15 → 16 → 17 → 18 → 19 (+ "Gỡ bỏ Python")
```
Chạy song song ngay: **01, 03, 04, 14** (file rời nhau). 05→08 tuần tự vì cùng đụng form `profile/**`, `shared-units/**`.

## Nguyên tắc chung
- Mọi chữ hiển thị qua `messages/{vi,en}` (namespace mới ghi từng phase + 1 dòng `messages/*/index.ts`); không "Python"/"1:1"/".bat"/"cửa sổ đen" trong chữ giao diện; nút trong bảng = chip viền trung tính (`LINK_CHIP`).
- Phase trang theo `plans/261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md` §1–§9: cổng `evon:ui-ux` (tệp `phase-XX-ui-gate-proposal.md` viết ở đầu phase), probe trên **bản chép** dữ liệu dev, không bao giờ trên DB của Vi; §9: đổi route/khối/nút → sửa `guide-screen-pages.ts` + `messages/*/guide-screen-*.json` cùng commit.
- Lô-gic nghiệp vụ RED trước. File code < 200 dòng, tên kebab-case. Mỗi phase một commit (phase trang: commit dáng + commit chữ).
- Kiểm mỗi phase: `npm run typecheck && npm run lint && npm test` + E2E/axe route đụng (`E2E_PYTHON_DB=<golden copy>`, một Playwright mỗi repo; kiểm `git log` trước commit vì phiên khác có thể commit hộ).
- Một nguồn nghĩa trường (phase 06, messages `ruleSettingHelp`, mỗi cài đặt một nhóm khoá) dùng cho nút ⓘ + popover 4 phần, hướng dẫn (15) và gói "Sao chép cho AI" (13). Câu tiếng Việt: chủ dự án tự viết ở `setting-explanations-draft-vi.md` (planner không tạo/ghi đè), duyệt trước khi vào messages. P4 nhập nguồn này vào khai báo cài đặt.

## Sở hữu file
Chi tiết trong từng phase (mục "Related Code Files"). File chung tuần tự (bên sau rebase, mỗi phase thêm dòng): `messages/{vi,en}/index.ts`, `tests/e2e/accessibility.spec.ts`, `components/features/guide/guide-screen-pages.ts`, `components/features/rules-edit/rules-edit-routes.ts` (01 tạo hàm, 08 đổi đích).

## Ngoài phạm vi
Bộ máy quy tắc chung / DSL, cài đặt do người dùng tự tạo, form sinh tự động từ schema cho mọi thứ, Excel, gọi API AI trong app.

## Kiểm chứng tổng / Done
Từ mỗi FAIL/MANUAL có đích quy tắc → một bấm tới đúng ô; xem trước hồ sơ đổi kết quả trên mẫu thật < 1,5 s; 3 nhóm "0 tác động" đều có Thử ra kết quả thật; mọi trường quan trọng có đủ 4 phần nghĩa vi+en (test gác); `/rules/shared` chỉ còn chuyển hướng; vòng xuất → nhập → xuất vẫn 0 thay đổi; parity + `npm test` không đổi kỳ vọng; axe 0 serious/critical.

## Rollback
`git revert` từng commit phase; không migration, không đổi dữ liệu quy tắc → không cần khôi phục DB. Phase 08 giữ chuyển hướng URL cũ nên revert không gãy dấu trang.

## Câu hỏi mở cho chủ dự án
1. Trang kết quả (sản phẩm, lệch, collection) được phép có nút dẫn vào màn sửa không, hay chỉ "Xem quy tắc" (chỉ đọc) rồi mới sửa? (Đề xuất: dẫn thẳng vào sửa, vì sửa vẫn qua xác nhận.)
2. Duyệt bộ nhãn dễ hiểu ở [phase-07-ui-gate-proposal.md](phase-07-ui-gate-proposal.md) (giá, `cover_inside`, slug, kiểu giá, ký hiệu mẫu tên).
3. Ô "Quyết định": đề xuất không tự ghi vào dữ liệu `decision`; "ai quyết định" hiện = quyết định đã lưu + "sửa lần cuối" lấy từ lịch sử. Đồng ý?
4. Vị trí mới của tham số kiểm (ngưỡng, từ khoá tên, đặt tên, chính tả, người nhận): trong `/rules/catalog` theo từng quy tắc, hay một trang "Cài đặt kiểm tra" chia Giá / Tên / Mô tả? (Đề xuất: trang chia theo vùng, phase 08.)
5. Ngưỡng cảnh báo phase 11 (từ khoá ≤ 3 ký tự; khớp > 20 collection; ngưỡng lệch > 50 % so với cũ) có hợp không?
6. Gói "Sao chép cho AI" có kèm giá không, hay mặc định che giá trừ khi tick? (Đề xuất: kèm, có câu nhắc chia sẻ dữ liệu.)
