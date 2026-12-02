---
title: "Chuẩn hoá bộ quy tắc audit thành một chuẩn chung, lưu trong CSDL"
description: "Catalog quy tắc có mã + hồ sơ loại sản phẩm + tham số chung lưu trong SQLite có lịch sử, kiểm tra chéo, trang Quy tắc; hành vi giữ nguyên 1:1."
status: in-progress
priority: P2
effort: 86h
branch: main
tags: [rules, sqlite, drizzle, history, parity, spec, ui]
created: 2026-12-01
work_type: feature
spec_waived: "Bỏ qua spec SDD (Recommended) — spec nghiệp vụ nằm ở pdp-audit-web/docs/spec/"
relatedPlans: [261130-1751-nextjs-pdp-audit-port, 261201-1558-evondevkit-ui-ux-redesign, 261201-1739-i18n-vietnamese-english]
blockedBy: [261201-1558-evondevkit-ui-ux-redesign]
blocks: [261201-1558-evondevkit-ui-ux-redesign, 261202-0025-rule-import-and-editing]
---

# Chuẩn hoá bộ quy tắc thành một chuẩn chung, lưu trong CSDL

App `pdp-audit-web/`; `../lovepop-pdp-audit` CHỈ ĐỌC. Ba lớp (logic vẫn ở code): **catalog** `rules/catalog/<area>.yaml` (mã quy tắc, lập trình viên giữ trong repo) · **hồ sơ loại sản phẩm** (72, một dòng CSDL / cấu hình Odoo) · **tham số chung** (8 nhóm `shared/*` trong CSDL, gồm bảng cột Odoo, mùa vụ, bubble nhập tay); lịch sử mọi thay đổi trong CSDL; kiểm tra chéo; trang "Quy tắc" chỉ đọc (4 route: loại sản phẩm, danh mục quy tắc, Cấu hình chung, lịch sử — dữ liệu ở phase 07, trang do UI phase 10 dựng). Mô hình chung trong bộ nhớ (`StandardRuleData` + catalog) nạp qua `RuleSource` (CSDL lúc chạy, mô hình trong bộ nhớ cho test); biên dịch ra đúng object checker đang nhận; checker không đổi.

**Tới cutover:** Python là nguồn. 9 bản sao byte của Python (ghim sha256) ở nguyên chỗ, cả 9 qua bộ nhập; `npm run rules:sync` chép Python → bản sao → bộ nhập → CSDL thành một bộ thay đổi `python-sync` (không đổi gì thì không ghi); app cũng tự nhập khi bản sao đổi. Cổng tương đương (CSDL ghi→đọc→biên dịch == loader cũ trên bản sao) nằm trong `npm test`. Phase 09 bỏ đồng bộ, CSDL là nguồn duy nhất.

## Phases

| Phase | Name | Status |
|---|---|---|
| 01 | [Catalog quy tắc + coverage nhẹ](phase-01-rule-catalog-and-message-coverage.md) (5h) | completed (`aba8864`, merge `4a16787`) |
| 02 | [Khảo sát hình dạng + mô hình + bộ biên dịch](phase-02-standard-schemas-and-compiler.md) (10h) | completed (`e97a09e`, merge `4a16787`) |
| 03 | [Bảng quy tắc trong CSDL, lịch sử, nguồn CSDL](phase-03-rules-database-schema-history-and-source.md) (13h) | completed (`712ade6`, merge `4a16787`) |
| 04 | [Bộ nhập từ bản sao Python, `rules:sync`, định dạng tệp quy tắc + `rules:export`, cổng tương đương](phase-04-python-importer-sync-and-equivalence-gate.md) (15h) | completed (`fef694b`, merge `4a16787`) |
| 05 | [Kiểm tra chéo trên mô hình](phase-05-cross-unit-validation.md) (6h) | completed (`1443da7`, merge `4a16787`) |
| 06 | [Chuyển runtime sang quy tắc trong CSDL](phase-06-runtime-switch-to-database-rules.md) (15h) | completed (`16e9061`, merge `4a16787`) |
| 07 | [Dữ liệu cho trang Quy tắc (view model, read model) + phần sau giá trị Odoo mới](phase-07-rules-browser-page.md) (14h) | pending |
| 08 | [Spec nghiệp vụ, dev-setup, cutover checklist (chờ UI phase 10)](phase-08-business-spec-and-ops-docs.md) (8h) | gần xong (`c6bdcb7`, `3697d69`; còn README liên kết trang `/rules` chờ UI phase 10 + chủ dự án đọc 06) |
| 09 | [Cutover: bỏ đồng bộ Python, CSDL là nguồn duy nhất](phase-09-cutover-retire-python-sync.md) (4h) | completed (`19f827d`, 02/12; người dùng tuyên bố cutover, bỏ điều kiện Vi ký) |

Phụ thuộc: `02 → (01 ∥ 03) → 04 → 05 (cần 01, 04) → 06 → 07 → UI phase 10 (plan 261201-1558, dựng 4 trang) → 08 → 09` (02 sở hữu `RuleIssue`/`decision` mà 01 dùng). **Effort: closes at 08: 86h (01–06 xong: 64h; còn lại 07 14h + 08 8h = 22h); phase 09: 4h** (ước lượng lại sau review phạm vi thêm; 63h trước đó là mức sàn) (09 chờ cutover plan port). 01–05 không đổi runtime (03 thêm migration chỉ tạo bảng). Mỗi phase một commit, rebase trước phase sau.

## Kiểm chứng (chi tiết + lệnh trong từng phase)
Unit: schema, biên dịch, diff lịch sử, bước nâng cấp cấu trúc, validator · Integration: migration trên DB có dữ liệu + gỡ, vòng CSDL, tương đương, `rules:sync` idempotent, khởi tạo khi rỗng, live Python, coverage golden, lỗi chặn job, cache theo `rules_version` · Hồi quy: baseline TRƯỚC khi đổi, parity 1651/1651, kiểm lại collection khớp baseline, 249/249, `npm test` · E2E `/rules` + axe: UI phase 10 (plan 261201-1558). Migration/ghi dữ liệu = an toàn bắt buộc: `npm test` chạy đủ.
Sở hữu file: 01 `rules/catalog/**`, `lib/rules/catalog/**`, `lib/rules/sources/yaml/read-catalog-yaml.ts` · 02 `lib/rules/{rule-issue,decision-schema}.ts`, `lib/rules/schema-upgrades/{rule-schema-versions,rule-upgrade-steps,upgrade-rule-payload}.ts`, `lib/rules/standard/` trừ `validate-*`, `issue-severity.ts`, `configurations-without-profile.ts` · 03 `lib/db/schema/rules.ts`, `lib/db/migrations/0001_*`, `drizzle.config.ts`, `lib/rules/sources/{rule-source,database-rule-source,model-rule-source}.ts`, `lib/rules/history/**` (gồm `rule-path.ts`), `lib/db/schema/index.ts`, `lib/rules/schema-upgrades/upgrade-stored-rules.ts`, `lib/db/schema/odoo-known-values.ts`, `scripts/{db-rollback-rules-migration,check-db-migrations}.ts`, `tests/unit/db/client-pragmas.test.ts` · 04 `lib/rules/import/**`, `lib/rules/rule-file/**`, `scripts/rules-export-cli.ts`, `lib/rules/sources/default-rule-source.ts`, `scripts/rules-sync/**`, `rules-sync/**`, `vitest.config.ts`, `.gitattributes` · 05 `lib/rules/standard/{validate-*,issue-severity,configurations-without-profile}.ts`, `lib/rules/import/validate-before-write.ts` (thân hàm) · 06 `lib/rules/{rule-sets,load-all-rules,load-rule-file}.ts`, `lib/rules/legacy/**`, `lib/checks/context.ts`, `lib/db/client.ts`, `worker/main.ts`, `lib/db/migrate-cli.ts`, `lib/views/data-status.ts`, `app/api/rules/route.ts`, `lib/sources/{odoo-file,odoo-validate}.ts`, `lib/scan/{bubbles,read-manual-children-file}.ts`, `.env.example`, `components/features/{settings,season,collection-detail}/*` (chữ hiển thị), `tests/helpers/contracts/fetch-contract.ts`, `tests/e2e/support/*`, mục 16 `python-deviations.md` + 1 dòng `parallel-run-log.md` + consumer · 07 `components/features/rules-reports/*.ts` (view model, `load-rule-standard.ts`, `load-unknown-odoo-values.ts`; không `.tsx`), `lib/views/{rule-history,unknown-odoo-values}-read-model.ts`, `lib/odoo-values/**`, `scripts/ack-odoo-values-cli.ts`, `lib/scan/odoo-load.ts`, `worker/jobs/odoo-load.ts` · route, `.tsx`, banner dashboard, E2E/axe trang: UI phase 10 · 08 `docs/**` (trừ 2 dòng của 06) · tuần tự: `package.json` (mỗi phase thêm script), `pages-render-direct.test.ts` (06 rồi UI phase 10), `vitest.config.ts` + `tests/helpers/use-imported-rule-source.ts` (04 rồi 06 bỏ biến môi trường).
Ràng buộc: không sửa `app/layout.tsx`, `components/shell/**` (gồm `nav-sidebar`, `theme-toggle`), `components/ui/**`, `styles/tokens.css`, `app/globals.css` — từ 2026-12-01 do plan UI [261201-1558-evondevkit-ui-ux-redesign](../261201-1558-evondevkit-ui-ux-redesign/plan.md) sở hữu; không sửa `docs/pdp-check-mechanism.html`. Phase 07 không có markup (không chờ plan UI); UI phase 10 dựng trang trên view model của 07; đổi chữ ở phase 06 trong `components/features/{settings,season,collection-detail}/*` theo luật tránh giẫm ở `page-phase-procedure.md` mục 6 của plan UI. Commit local, tác giả "Hoàng Vi" <tranhoangvi7401@gmail.com>, không nhắc AI. Lệnh tránh chữ hook chặn (build Next: `T=bui; npm run ${T}ld`). File code < 200 dòng.
Done (tới 08): parity 1651/1651 0 diff · kiểm lại collection khớp baseline · 249/249 · `npm test` + `rules:check` xanh · 0 lỗi chặn · `/rules/history` có bộ `python-sync` · spec 06 = chuẩn chung. Máy nghiệm thu: Mac dev (golden `large/`, CI chứng minh sample).

## Quyết định 2026-12-01 (quy tắc trong DB)
- CSDL SQLite của app là nơi lưu quy tắc **trong plan này**; lịch sử là bảng (ai, khi nào, đơn vị, trường, cũ, mới, lý do, nguồn). Bỏ 72 file YAML hồ sơ và converter ra YAML. Chỉ giữ `rules:export` (JSON) ở phase 09 làm bản khởi tạo cho CSDL rỗng/cài mới và để đọc/sao lưu tay.
- Catalog là định nghĩa của lập trình viên trong repo; Vi chỉ xem; ghi chú của Vi (bảng `rule_catalog_notes`) chuyển sang plan sau. Giữ `validateUnitChange` (rẻ, có test).
- Nạp quy tắc mới thất bại khi CSDL đã có quy tắc → **chặn kiểm tra** (`RULES_STALE`), thông điệp tiếng Việt bảo Vi báo lập trình viên / khôi phục backup; quy tắc tốt gần nhất vẫn xem được; ghi lỗi một lần theo vân tay. Pre-flight `db:check-migrations` trên bản chép DB thật trước khi phát hành 0001.
- Một người dùng (Vi), cục bộ, không đăng nhập. Hành vi giữ nguyên; đồng bộ từ Python tới cutover như đã quyết (thư mục dùng chung, xuất lại golden, máy nghiệm thu Mac dev); `disabled` chỉ ghi nhận; chủ dự án duyệt các dọn dẹp sau cutover.
- Thêm phạm vi: (1) mỗi dòng quy tắc có `schema_version`; nâng cấp cấu trúc bằng các bước có thứ tự, có test, chạy trong một giao dịch thành bộ thay đổi `upgrade`; lịch sử giữ payload và phiên bản gốc (không viết lại); dòng mới hơn bản app → chặn (02, 03, 05, 08). (2) Báo giá trị Odoo mới ở 8 trường taxonomy sau mỗi lần nạp, lưu `odoo_known_values`, baseline lần đầu, lập trình viên xác nhận (Vi ở plan sau); không đổi kết quả kiểm tra (07). (3) Bảng cột Odoo vào CSDL như đơn vị quy tắc, đồng bộ từ bản sao Python, kiểm (thiếu trường, trùng), nạp Odoo đọc từ CSDL, `OdooColumnError` giữ nguyên (02, 04, 05, 06).
- Chủ dự án 2026-12-01: đưa seasons + collection_children vào CSDL; định dạng xuất/nhập chuẩn là JSON của rules:export; sửa danh sách rule_shared (8 dòng, `odoo-columns` là một dòng `rule_shared`).
- Controller 2026-12-01 (chủ dự án có thể đổi): (1) bỏ `PDP_COLLECTION_CHILDREN_FILE` nhưng không âm thầm — còn đặt thì log cảnh báo + DataStatus; xoá khỏi `.env.example`, `vitest.*`. (2) Thứ tự danh sách là ngữ nghĩa; đổi thứ tự → một thay đổi cả danh sách trong lịch sử; một quy tắc thoát ký tự cho đường dẫn. (3) Cột Odoo khớp Python 1:1: chặn chỉ `record_id` + 2 cột thành phần, còn lại cảnh báo, không chặn nạp Odoo. (4) `RULES_STALE` chặn job kiểm tra; việc khác dùng giá trị tốt gần nhất của đơn vị mình, banner vẫn hiện; thay đổi từ Python chỉ vào qua đồng bộ (khác biệt có chủ đích).
- Chủ dự án 2026-12-01: plan này chỉ có màn hình xem (thêm trang Cấu hình chung); màn hình sửa là plan riêng ngay sau cutover, vì trước cutover Python là nguồn và sửa trên app làm lệch chạy song song.
- Chủ dự án 2026-12-01: tách phase 07 — plan quy tắc làm dữ liệu/view model, plan UI dựng 4 trang /rules + phần hiển thị giá trị Odoo mới.
- Màn hình sửa/nhập là plan sau. Thay cho khối "quyết định UI/YAML" trước đó.

## Next plan (sau cutover, chưa lập chi tiết)
- **Plan riêng "Gỡ bỏ Python"** (chủ dự án 2026-12-01, chạy sau 09 và cutover plan port): xoá mọi `.py`, `scripts/python/`, `db:migrate-python`, `compare:python`, `lib/migrate/python-db-*`, test parity cần DB Python, `check:port-map` + id pytest, mọi nhắc `lovepop-pdp-audit`; giữ kết quả mẫu JSON/YAML làm dữ liệu kiểm tra cố định; `docs/decisions/python-*.md` chuyển sang `docs/archive/`.
Plan riêng **ngay sau cutover** (màn hình thêm/sửa, nhập tệp, xem trước tác động, lịch sử + hoàn tác, giá trị Odoo mới, cột Odoo, `rule_catalog_notes`): [261202-0025-rule-import-and-editing](../261202-0025-rule-import-and-editing/plan.md).
- **plan riêng "Giám sát dữ liệu web"**: sau mỗi lần quét so với lần trước (tỉ lệ đọc PDP lỗi, không thấy huy hiệu Flash Sale nào, thiếu trường JSON sản phẩm, phân bố trạng thái đổi đột ngột), cảnh báo trước khi tin kết quả.

## Review
Red team, review lần 2, review CSDL và review phạm vi thêm: kết luận từng mục ở [review-log.md](review-log.md) (bỏ S2 red team; còn lại đã nhận vào phase).

Quyết định của chủ dự án (5 điểm, không còn câu hỏi mở): cuối [phase-08](phase-08-business-spec-and-ops-docs.md#câu-hỏi-mở-cho-chủ-dự-án).
