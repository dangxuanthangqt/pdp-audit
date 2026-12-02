---
title: "Nhập tệp quy tắc và sửa quy tắc trên màn hình (72 hồ sơ + 8 nhóm chung)"
description: "Một định dạng (JSON của rules:export) + một quy trình kiểm cho cả nhập tệp lẫn sửa tay; xem khác biệt, xem trước tác động, lịch sử, hoàn tác, hướng dẫn + tệp mẫu."
status: in-progress
priority: P2
effort: 93h
branch: main
tags: [rules, import, edit, json-schema, history, undo, ui, i18n]
created: 2026-12-02
work_type: feature
spec_waived: "Bỏ qua spec (Recommended)"
relatedPlans: [261201-1055-unified-rule-standard, 261130-1751-nextjs-pdp-audit-port, 261201-1558-evondevkit-ui-ux-redesign, 261201-1739-i18n-vietnamese-english, 261201-2156-in-app-user-guide]
blockedBy: []
blocks: [261202-2229-rule-editing-usability-for-non-tech]
---

# Nhập tệp quy tắc và sửa quy tắc trên màn hình

App `pdp-audit-web/` (git root, `main`). Một người dùng (Vi), cục bộ, không đăng nhập. Phase 09 plan quy tắc đã xong 02/12 (`19f827d`), phase 02+ chạy được. Chạy **sau phase 09 plan quy tắc** (CSDL là nguồn duy nhất, `rules/rules-seed.json` có) — 09 lại chờ cutover plan port (Python dừng, Vi ký) → plan port cũng chặn ở đây: sửa trên app trước cutover làm lệch chạy song song. Chuỗi: `quy tắc 09 → 01 → 02 → 03 → 04 → (05 → 06 → 07) ∥ 08 ∥ 09 → 10`.

Lõi: **một định dạng** (tệp `pdp-audit-rules` của `rules:export`, `lib/rules/rule-file/`), **một quy trình kiểm** (`prepareRuleChange`: cấu trúc → giá trị cho phép → tham chiếu → kiểm chéo, dựng trên `readRuleFile`, `validateUnitChange`, `validateRuleSet`), **một đường ghi** (bản nháp `rule_drafts` → khác biệt → tác động → xác nhận có lý do → `applyRuleChangeSet` với `expectedVersion` → một bộ thay đổi; hoàn tác cả bộ = một bản nháp nữa). Nhập tệp, sửa tay, tạo hồ sơ từ giá trị Odoo mới, hoàn tác đều đi đường này.

## Phases

| Phase | Name | Status |
|---|---|---|
| 01 | [Lược đồ JSON có phiên bản, quy trình kiểm chung, câu lỗi tiếng Việt](phase-01-json-schema-and-unified-validation-pipeline.md) (10h) | completed (`7814c49`, 02/12 — chạy sớm trước cutover vì chỉ lib) |
| 02 | [Bản nháp, ghi bộ thay đổi, hoàn tác, sao lưu, migration 0002, `rules:import`](phase-02-draft-apply-undo-backup-and-import-cli.md) (12h) | completed (merge `49ff936`, 02/12) |
| 03 | [Xem trước tác động (job worker chạy thử bộ quy tắc mới)](phase-03-impact-preview-dry-run-job.md) (8h) | completed (merge `43eb0bf`, 02/12) |
| 04 | [Màn nhập tệp `/rules/import` + khối duyệt dùng chung](phase-04-import-screen-and-shared-review-panel.md) (10h) | completed (merge `d081ae2`, 02/12) |
| 05 | [Sửa tay hồ sơ loại sản phẩm: form, nhân bản, khoá phiên bản](phase-05-product-type-profile-edit-forms.md) (14h) | completed (merge `c81921d`, 02/12) |
| 06 | [Sửa tay 8 nhóm cấu hình chung (gồm bảng cột Odoo)](phase-06-shared-group-edit-forms-incl-odoo-columns.md) (12h) | completed (merge `8673eef`, 02/12) |
| 07 | [Giá trị Odoo mới: xác nhận, tạo hồ sơ một bước; ghi chú danh mục](phase-07-odoo-value-confirm-and-catalog-notes.md) (8h) | completed (merge `9d246ee`, 02/12) |
| 08 | [Lịch sử: lọc người sửa / nguồn, hoàn tác trên màn hình](phase-08-history-filters-and-undo-screen.md) (6h) | completed (merge `537ead0`, 02/12) |
| 09 | [Trang hướng dẫn viết tệp + tệp mẫu có test](phase-09-rule-file-guide-and-example-files.md) (8h) | completed (merge `6b08933`, 02/12) |
| 10 | [Spec nghiệp vụ, dev-setup, quét E2E + axe](phase-10-business-spec-docs-and-e2e-axe-sweep.md) (5h) | pending |

## Phụ thuộc
- Trong plan: `01 → 02 → 03 → 04`; `04 → 05 → 06` (06 dùng `fields/**` của 05); `05 → 07` (tạo hồ sơ dùng form 05); `04 → 08`; `02 → 09` (phần lib/test chạy được song song 04–08, trang chờ `/guide`); `10` chờ tất cả.
- Ngoài: quy tắc `261201-1055` phase 09 (và 07, 08); port `261130-1751` cutover (gián tiếp qua quy tắc 09, ghi rõ); i18n `261201-1739` (mọi chữ qua `messages/{vi,en}`, guard chữ Việt cứng); hướng dẫn `261201-2156` phase 04 (`/guide` có thật để thêm trang con); UI `261201-1558` phase 10 (4 trang `/rules` dựng xong) + `page-phase-procedure.md` (cổng skill, probe, §8, §9).
- Hướng dẫn theo màn `261201-2156` phase 11–12 (02/12): trang mới dưới `/rules/**` hoặc nút sửa → thêm route vào `routes` của `rules` trong `components/features/guide/guide-screen-pages.ts` và sửa `messages/{vi,en}/guide-screen-rules.json` cùng commit (§9 bước 6); `tests/unit/ui/guide-screens-coverage.test.ts` đỏ nếu thiếu. `/guide/rule-file` (phase 09) là route tĩnh, không đụng `/guide/[screen]`.
- Tách riêng, chỉ tham chiếu: plan "Gỡ bỏ Python" (sau quy tắc 09), plan "Giám sát dữ liệu web".

## Quyết định chính (planner, đổi được — người dùng duyệt phạm vi 2026-12-02)
1. JSON Schema sinh bằng `z.toJSONSchema` (zod 4.6) từ chính schema đơn vị; phục vụ ở `/api/rules/schema`, không chép tay. Ràng buộc `superRefine` (không biểu diễn được) liệt kê trong trang hướng dẫn từ mã lỗi.
2. `RuleIssue` thêm trường tuỳ chọn `detail` (mã con của zod, giá trị cho phép) → câu tiếng Việt theo khoá `ruleIssues.*`; câu tiếng Anh cũ là dòng kỹ thuật chép được.
3. Bản nháp lưu trong bảng `rule_drafts` (migration 0002, cùng `rule_catalog_notes`, cột `odoo_known_values.ack_note`); bản đã áp dụng giữ ảnh "trước" của các đơn vị đụng tới → hoàn tác không phải dựng ngược từ lá lịch sử.
4. Hoàn tác chỉ cho bộ thay đổi do plan này ghi (`import`, `ui`, `undo`) và chỉ khi chưa bộ nào sau đó đụng cùng đơn vị (từ chối, nêu bộ chặn).
5. Tác động chạy ở worker (job `rules-impact`): chạy **cả** bộ cũ và bộ mới trên cùng sản phẩm đã kiểm → số đổi do quy tắc, không do dữ liệu.
6. Sao lưu CSDL trước mỗi lần nhập tệp và hoàn tác; sửa tay một đơn vị không sao lưu (lịch sử + hoàn tác đủ).
7. Nguồn mới: `import` "Nhập từ file", `ui` "Sửa tay", `undo` "Hoàn tác". Người sửa: web = `PDP_APP_USER` (mặc định "Vi"), CLI = `PDP_RULES_ACTOR` / tên người dùng máy.
8. Excel: **ngoài phạm vi** (YAGNI) — JSON + hướng dẫn + tệp mẫu đủ; mở lại nếu Vi vướng (câu hỏi mở).

## Quyết định thêm 02/12
- Danh sách loại bỏ qua suy ra từ `audited: false` trong CSDL (làm ở quy tắc phase 09) → phase 05/07 được thêm loại không kiểm, bật/tắt audited, xoá loại bỏ qua. Phase 02 phải từ chối áp dụng khi `RULES_SOURCE_OF_TRUTH !== 'app'`.

## Sở hữu file (chi tiết trong từng phase)
01 `lib/rules/edit/{rule-file-json-schema,prepare-rule-change,merge-rule-file,rule-change-diff,issue-location,issue-sentence-keys,form-field-descriptors}.ts`, `lib/rules/rule-issue.ts` (chỉ `detail`), `messages/{vi,en}/{ruleIssues,rulesEdit,rulesProfileEdit,rulesSharedEdit,rulesOdooNotes,guideRuleFile}.json` + 1 dòng mỗi `index.ts`, `tests/unit/rules-edit/**` (khởi tạo) · 02 `lib/db/schema/{rule-drafts,rule-catalog-notes}.ts`, `odoo-known-values.ts` (cột), `index.ts`, `lib/db/migrations/0002_*`, `lib/rules/edit/{rule-drafts-store,apply-rule-draft,undo-draft,rule-file-upload,rule-actor}.ts`, `write-rule-change-set.ts` (nguồn), rollback script, `app/api/rules/{drafts,export,schema}/**`, `scripts/rules-import-cli.ts`, `package.json`, `.env.example`, nhãn nguồn · 03 `lib/rules/edit/{rule-impact,impact-products}.ts`, `lib/jobs/job-types.ts`, `worker/jobs/rules-impact.ts`, `worker/handler-registry.ts` · 04 `app/(pages)/rules/import/**`, `components/features/rules-edit/{review,import}/**` · 05 `app/(pages)/rules/product-types/**`, `components/features/rules-edit/{fields,profile}/**` · 06 `app/(pages)/rules/shared/[unit]/**`, `components/features/rules-edit/shared-units/**` · 07 `lib/rules/catalog-notes/**`, `lib/odoo-values/acknowledge-odoo-values.ts`, `app/api/{odoo-values,rules/catalog-notes}/**`, `components/features/rules-edit/{odoo-values,catalog-notes}/**` · 08 `lib/views/rule-history-{filter,read-model}.ts`, `components/features/rules-edit/history/**` · 09 `rules/examples/**`, `app/(pages)/guide/rule-file/**`, `components/features/guide-rule-file/**`, `app/api/rules/examples/**` · 10 `docs/**`.
Tuần tự (mỗi phase thêm 1–2 dòng, bên sau rebase): `tests/e2e/accessibility.spec.ts`, `package.json`, file trang `/rules*` do UI 10 dựng (chỉ nút/đường dẫn tới màn sửa), `apply-rule-draft.ts` (02 rồi 07).

## Kiểm chứng tổng
Mỗi phase: `npm run typecheck && npm run lint && npm test` (ghi dữ liệu/migration = an toàn bắt buộc → chạy đủ) + E2E/axe của route. Lô-gic nghiệp vụ RED trước (test đỏ đúng lý do rồi mới code). Phase trang theo `page-phase-procedure.md` §1–§9, probe trên **bản chép** thư mục dữ liệu dev, không bao giờ trên DB của Vi.
Done: vòng xuất → nhập → xuất cho bộ giống hệt (0 thay đổi); mọi tệp mẫu hợp lệ qua, mọi tệp lỗi ra đúng mã + câu; nhập/sửa/hoàn tác mỗi thao tác đúng một bộ thay đổi có nguồn + người + lý do (+ tên tệp + sha256 khi nhập); axe 0 serious/critical trên mọi route mới; guard chữ "Python"/"1:1" xanh; parity + `npm test` không đổi kỳ vọng.

## Rollback
Mỗi phase một commit (phase trang: commit dáng + commit chữ) → `git revert`. Migration 0002 có đường gỡ trong `db:rollback-rules` (bảng mới + cột). Dữ liệu quy tắc: mọi lần nhập/hoàn tác có backup ngay trước; mọi thay đổi có hoàn tác.

## Quyết định câu hỏi mở
Đã chốt 2026-12-02 (giữ theo đề xuất của plan): xem mục "Quyết định" cuối [phase-10](phase-10-business-spec-docs-and-e2e-axe-sweep.md#quyết-định-chủ-dự-án-2026-12-02-giữ-theo-đề-xuất-của-plan).

**Thêm 02/12 (người dùng "ok"):** dịch nội dung quy tắc sang tiếng Anh — ~140 câu tiếng Việt trong `rules/catalog/*.yaml` (`purpose`, điều kiện `outcomes`, phần nói của `decision.source`/`note`) hiện tiếng Việt ở chế độ EN trên `/rules/catalog`. Cần trường tiếng Anh song song trong YAML + luồng nạp vào DB + hiển thị theo ngôn ngữ. Tạm thời mô tả trang EN đã ghi "their explanations are written in Vietnamese" (commit `37ecfb0`).
