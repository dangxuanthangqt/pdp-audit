# Phase 02 — Bản nháp, ghi bộ thay đổi, hoàn tác, sao lưu, migration 0002, `rules:import`

## Context Links
- `pdp-audit-web/lib/rules/history/{apply-rule-change-set,write-rule-change-set,rule-rows-mapping,rollback-rules-migration}.ts`
- `lib/db/schema/{rules,odoo-known-values,index}.ts`, `lib/db/migrations/{0000_init,0001_rules_tables}.sql`, `scripts/{db-rollback-rules-migration,check-db-migrations}.ts`
- `lib/migrate/backup.ts` (`backupDatabase`, prefix + keep), `app/api/backup/route.ts`
- `lib/views/api-boundary.ts` (`handle`, `readJson`, `HttpError`), `lib/jobs/request-guards.ts` (`rejectCrossSite`), mẫu tải lên `app/api/sources/odoo/upload/route.ts`
- `scripts/rules-export-cli.ts` (mẫu CLI), `components/features/rules-reports/labels/rule-label-text-vi.ts` (`CHANGE_SOURCE_LABEL`, hoặc `messages/{vi,en}/rules.json` nếu i18n đã chuyển)
- Phase 01: `lib/rules/edit/prepare-rule-change.ts`

## Overview
Priority P1 · 12h · completed (chưa commit). Đường ghi duy nhất cho nhập tệp, sửa tay, hoàn tác. Có migration + ghi dữ liệu → an toàn bắt buộc, `npm test` đủ, RED trước.

## Key Insights
- `applyRuleChangeSet` đã: một giao dịch `BEGIN IMMEDIATE`, so khác ngay trong khoá, `expectedVersion` bắt buộc với nguồn không dựng lại được (`RULES_VERSION_CONFLICT`), từ chối hàng cũ/mới schema. Comment đã dành chỗ cho `ui`, `import`, `undo` → chỉ thêm vào `RULE_CHANGE_SOURCES` (không vào `REBUILDABLE_RULE_SOURCES`).
- `rule_change_sets.source_ref` có sẵn → `file:<tên>;sha256:<hex>` (nhập), `undo:<id bộ>` (hoàn tác).
- Lịch sử chỉ giữ lá; dựng ngược đơn vị từ lá là rủi ro. Bản nháp đã áp dụng giữ **ảnh trước** các đơn vị nó đụng (đọc trong cùng giao dịch) → hoàn tác = đặt lại ảnh đó, kiểm qua đúng quy trình.
- Sau quy tắc 09 `importIntoDatabase`/`rules:sync` đã bị xoá; guard ghi đè không còn → không xung đột với nguồn mới.
- Route hiện dùng route handler + `api-client.ts`, không server action → giữ nếp đó.

## Requirements
1. **Migration 0002** (Drizzle generate, tay rà SQL): bảng `rule_drafts` (`id`, `created_at`, `kind` `import|ui|undo`, `actor`, `base_version`, `candidate_json`, `file_name`, `file_sha256`, `undo_of_set_id`, `impact_job_id`, `impact_json`, `status` `open|applied|discarded`, `applied_change_set_id`, `before_units_json`, `ack_odoo_json`); bảng `rule_catalog_notes` (`rule_id` PK, `note`, `decision_json`, `updated_at`, `updated_by`) (UI ở 07); cột `odoo_known_values.ack_note` (theo ghi chú phase 07 quy tắc). Chỉ tạo, không chép dữ liệu.
2. **Rollback**: `db:rollback-rules` gỡ đúng 2 bảng + cột (SQLite: dựng lại bảng `odoo_known_values` giữ dữ liệu) + dòng migration; test trên DB có dữ liệu. Pre-flight `db:check-migrations` trên bản chép DB của Vi trước khi phát hành.
3. **Nguồn**: `RULE_CHANGE_SOURCES += ['import','ui','undo']`; nhãn "Nhập từ file", "Sửa tay", "Hoàn tác" (cùng commit để `Record<RuleChangeSource,…>` biên dịch).
4. **Bản nháp** `rule-drafts-store.ts`: tạo từ kết quả `prepareRuleChange` (chỉ khi `candidate` khác base; không đổi → trả "Không có gì thay đổi", không tạo); đọc; huỷ; dọn bản `open|discarded` cũ hơn 20 bản gần nhất (bản `applied` giữ mãi — cần cho hoàn tác).
5. **Tải tệp** `rule-file-upload.ts`: chỉ `.json` + `application/json|text/plain`, ≤ `MAX_RULE_FILE_BYTES` (2 MB, đo bản xuất thật ×5 rồi chốt), UTF-8 hợp lệ (bỏ BOM), sha256 trên byte gốc; không lưu tệp ra đĩa (nội dung vào `candidate_json`).
6. **Áp dụng** `apply-rule-draft.ts(draftId, reason)`: lý do bắt buộc (1–500 ký tự); `kind ∈ {import, undo}` → `backupDatabase({prefix:'before-rules-change'})` trước, lỗi sao lưu → từ chối; chạy lại `prepareRuleChange` trên CSDL hiện tại (lỗi chặn → từ chối); một giao dịch: đọc ảnh trước các đơn vị trong diff → `applyRuleChangeSet({source, actor, reason, sourceRef, expectedVersion: base_version})` → ghi `before_units_json`, `status=applied`, `applied_change_set_id`. Version lệch → `RULES_VERSION_CONFLICT` (UI: "Quy tắc vừa đổi, mở lại").
7. **Hoàn tác** `undo-draft.ts(changeSetId)`: chỉ bộ có bản nháp `applied` (nguồn `import|ui|undo`); từ chối nếu bộ thay đổi sau đó (kể cả `upgrade`) đụng cùng đơn vị → trả danh sách bộ chặn; đơn vị hiện tại khác `candidate` đã áp → từ chối; tạo bản nháp `kind: undo` = `prepareRuleChange({kind:'units'})` với ảnh trước (nâng cấp `schema_version` nếu cũ hơn; vắng → xoá hồ sơ). Áp dụng như mục 6 (có sao lưu). Hoàn tác một bộ `undo` = làm lại.
8. **API** (đều `handle` + `rejectCrossSite`, localhost): `POST /api/rules/drafts` (multipart `file` cho nhập; JSON `{unit,value,baseVersion}` / `{units}` cho sửa tay; JSON `{undoOf}`; cờ `check: true` = chỉ kiểm, không lưu bản nháp, cho form 05/06) → `{draftId, canApply, blocking, warnings, diff}` (lỗi = khoá + params + vị trí + dòng kỹ thuật); `GET /api/rules/drafts/[id]`; `POST /api/rules/drafts/[id]/apply` `{reason}`; `DELETE /api/rules/drafts/[id]`; `GET /api/rules/export` (tải bộ hiện hành, `Content-Disposition`, tên `pdp-audit-rules-<rules_version>-<ngày>.json`); `GET /api/rules/schema`.
9. **CLI** `npm run rules:import -- --file <f> --reason "<…>" [--dry-run] [--yes]`: cùng service; in khác biệt tóm tắt + lỗi (dòng kỹ thuật); `--dry-run` không ghi; không `--yes` thì hỏi; exit 0 ghi / 1 lỗi chặn / 2 sai cách dùng / 3 xung đột phiên bản. Tác động chạy tại chỗ (gọi `computeRuleImpact` của 03 khi có; trước 03 in "chưa có").
10. **Người sửa** `rule-actor.ts`: web `PDP_APP_USER` (mặc định `Vi`), CLI `PDP_RULES_ACTOR` → tên người dùng máy; `.env.example` thêm `PDP_APP_USER`.
11. **Vòng tròn** (test): xuất → nhập (tệp `full`) → 0 thay đổi, không bộ thay đổi; DB rỗng + nhập `rules-seed.json` → xuất lại giống byte (trừ đầu tệp).

## Architecture / Data flow
```
POST drafts ─► rule-file-upload (cỡ, kiểu, sha256) ─► prepareRuleChange(base=DB, change) ─► rule_drafts(open)
                                                                    │                 └─► enqueue rules-impact (03)
POST apply(reason) ─► [import|undo: backupDatabase] ─► prepareRuleChange lại ─► BEGIN IMMEDIATE
     đọc ảnh trước ─► applyRuleChangeSet(source, expectedVersion=base_version, sourceRef) ─► draft applied ─► COMMIT
POST drafts {undoOf} ─► kiểm bộ chặn ─► ảnh trước ─► prepareRuleChange(units) ─► draft(undo) ─► cùng đường apply
```

## Related Code Files
- Tạo: `lib/db/schema/{rule-drafts,rule-catalog-notes}.ts`, `lib/db/migrations/0002_*.sql` + `meta/*`, `lib/rules/edit/{rule-drafts-store,apply-rule-draft,undo-draft,rule-file-upload,rule-actor}.ts`, `app/api/rules/drafts/route.ts`, `app/api/rules/drafts/[id]/route.ts`, `app/api/rules/drafts/[id]/apply/route.ts`, `app/api/rules/export/route.ts`, `app/api/rules/schema/route.ts`, `scripts/rules-import-cli.ts`; test `tests/unit/rules-edit/{rule-drafts-store,apply-rule-draft,undo-draft,rule-file-upload,rules-round-trip,rules-import-cli}.test.ts`, `tests/unit/db/migration-0002-rollback.test.ts`, `tests/unit/web/rules-drafts-api.test.ts`.
- Sửa: `lib/db/schema/{odoo-known-values,index}.ts`, `lib/rules/history/{write-rule-change-set,rollback-rules-migration}.ts`, `scripts/db-rollback-rules-migration.ts`, `package.json` (`rules:import`), `.env.example`, nhãn nguồn (file nhãn hoặc `messages/{vi,en}/rules.json`), `tests/e2e/api-guards.spec.ts` (+ route mới).
- Không đụng: `lib/rules/standard/**`, `lib/checks/**`, `components/**`, `app/(pages)/**`.

## Implementation Steps
1. RED migration + rollback test (DB `:memory:` và bản chép có dữ liệu) → schema + `db:generate` → rà SQL.
2. RED `apply-rule-draft`: xung đột phiên bản, sao lưu hỏng → từ chối không ghi, lý do rỗng, đúng 1 bộ thay đổi + `source_ref` + `actor`, ảnh trước đúng.
3. RED `undo-draft`: bộ sau đụng cùng đơn vị → từ chối có danh sách; hoàn tác thêm/sửa/xoá hồ sơ; hoàn tác của hoàn tác; ảnh trước schema cũ → nâng cấp.
4. Store + upload + actor; API + test boundary (415, 413, 400, 409 xung đột, cross-site 403).
5. CLI + test tiến trình thật (mẫu `rules-cli-real-process.test.ts`).
6. Vòng tròn xuất→nhập→xuất.
7. `npm test` đủ; `db:check-migrations` trên bản chép DB của Vi.

## Todo List
- [x] Migration 0002 + rollback + pre-flight
- [x] Nguồn mới + nhãn
- [x] Bản nháp, tải tệp, áp dụng có sao lưu, hoàn tác
- [x] API 6 route
- [x] `rules:import` CLI
- [x] Test vòng tròn

## Success Criteria
- `npm run typecheck && npm run lint && npm test` xanh; parity không đổi; `db:rollback-rules` gỡ 0002 sạch trên DB có dữ liệu.
- Nhập tệp = đúng 1 bộ `import` có tên tệp + sha256 + người + lý do, 1 tệp backup mới; lỗi chặn → 0 ghi, 0 backup.
- Hoàn tác → CSDL bằng trạng thái trước bộ đó (so `writeRuleFile`), 1 bộ `undo`.
- Hai bản nháp cùng base, áp dụng lần lượt → bản thứ hai bị từ chối `RULES_VERSION_CONFLICT`.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit | upload (cỡ/kiểu/BOM/sha), actor, bộ chặn hoàn tác | Thuần |
| Integration (SQLite thật, `:memory:` + tệp) | migration/rollback, apply, undo, vòng tròn, xung đột, sao lưu | Ghi dữ liệu = an toàn bắt buộc; phải chạy SQL thật |
| Integration (route) | 6 route qua `handle`, guard | Hợp đồng API |
| CLI tiến trình thật | exit code, `--dry-run` không ghi | CLI là giao diện của lập trình viên |
| E2E | `api-guards.spec.ts` + route mới | Guard Origin/Host thật |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Migration hỏng DB của Vi | L | H | Pre-flight trên bản chép; app đã sao lưu trước migrate khi có dữ liệu; rollback có test |
| Nhập `full` xoá nhầm hàng loạt hồ sơ | M | H | Khác biệt nêu số xoá nổi bật (04); sao lưu trước; hoàn tác cả bộ |
| Sao lưu chậm / đầy đĩa | L | M | `keep` 10 theo prefix riêng; lỗi sao lưu → từ chối, câu rõ |
| Hoàn tác bị chặn vì bộ `upgrade` | L | L | Nêu bộ chặn; câu hỏi mở |
| `candidate_json` lớn | L | L | Giới hạn 2 MB; dọn bản nháp không áp dụng |

## Rollback
`git revert` + `npm run db:rollback-rules` (gỡ 0002). Dữ liệu quy tắc đã ghi bằng nguồn mới vẫn hợp lệ với code cũ (cùng bảng, cùng schema đơn vị); nhãn nguồn lạ hiện dạng mã.

## Security Considerations
Localhost + `rejectCrossSite` + JSON content-type (multipart chỉ ở POST drafts, kiểm `Content-Length` trước khi đọc); id bản nháp số nguyên kiểm zod; không đường dẫn tệp từ client; tệp không lưu ra đĩa, không thực thi; sha256 để truy vết; lý do/ghi chú giới hạn độ dài; lỗi trả `{error}` không lộ stack.

## Next Steps
03 điền `impact_json`; 04–08 dùng API; 07 thêm `ack_odoo_json` vào bước áp dụng.

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-02`, nhánh `rule-edit-phase-02`)
- **Migration 0002** `0002_rule_drafts_and_notes`: bảng `rule_drafts`, `rule_catalog_notes`, cột `odoo_known_values.ack_note`. Thử trên bản chép DB dev: `db:check-migrations` báo "0002 will apply"; `db:migrate` áp dụng (có backup `pre-migrate-*`, integrity ok, 2 bộ thay đổi cũ còn nguyên); `db:rollback-rules` gỡ 0002 (bỏ 2 bảng + cột bằng `DROP COLUMN`, giữ dữ liệu); chạy lại `db:migrate` áp lại sạch.
- **Rollback**: `db:rollback-rules` gỡ migration quy tắc **mới nhất** (0002 trước, chạy lần nữa mới gỡ 0001). Gỡ 0002 phải có `--force` khi có bản nháp đã áp dụng / ghi chú danh mục / `ack_note` (mất dữ liệu người viết; backup giữ).
- **Nguồn** `import`/`ui`/`undo` (không dựng lại được, bắt buộc `expectedVersion`) + nhãn {vi,en}.
- **Lõi** `lib/rules/edit/`: `rule-drafts-store`, `create-rule-draft`, `apply-rule-draft` (sao lưu trước import/undo, một giao dịch, giữ ảnh trước + sau), `undo-draft`, `evaluate-rule-draft`, `rule-file-upload`, `rule-actor`, `draft-api-boundary`, `format-draft-summary`.
- **API**: `app/api/rules/{drafts, drafts/[id], drafts/[id]/apply, export, schema}` (đều `handle` + chặn cross-site). **CLI** `npm run rules:import`. `.env.example`: `PDP_APP_USER`, `PDP_RULES_ACTOR`.
- **Lệch so với phase file** (có lý do): (1) cột thêm `after_units_json` (ảnh SAU, để từ chối hoàn tác khi đơn vị đã bị sửa ngoài app); (2) `candidate_json` chứa **thay đổi** (nội dung tệp / các đơn vị) chứ không phải mô hình đã dựng — áp dụng dựng lại trên quy tắc hiện tại; (3) chỉ lưu bản nháp khi áp dụng được và có khác biệt; lỗi chặn / không đổi / `check` trả kết quả với `draftId: null`; (4) tải tệp nhận cả kiểu rỗng (một số hệ thống không gửi kiểu); giới hạn 2 MB (bản xuất thật 98 KB); (5) kiểm vòng tròn "DB rỗng + seed" làm bằng `ensureRulesSeeded` rồi xuất = seed từng byte (không có nhập vào DB rỗng: không có nền để so); (6) test API đặt ở `tests/unit/rules-edit/` (đã nằm trong `npm test`) thay vì `tests/unit/web/`; (7) bỏ yêu cầu "từ chối khi `RULES_SOURCE_OF_TRUTH !== 'app'`" (đã cutover).
- **Chưa làm / để phase sau**: tác động (`impact_job_id`/`impact_json`, phase 03; CLI in "chưa có"), `ack_odoo_json` (phase 07), E2E `api-guards.spec.ts` đã sửa nhưng chưa chạy.
- **Sửa theo review (02/12)**: tên tệp làm sạch (bỏ ký tự điều khiển và `;`, gộp khoảng trắng, tối đa 200 ký tự giữ đuôi) ở cả web và CLI nên `source_ref` giữ dạng `file:<tên>;sha256:<hex>` mà không giả mạo được; tác nhân web mặc định là tên người dùng máy (như CLI), không còn tên riêng; lỗi `BACKUP_FAILED` ra ngoài là câu cố định + `code` (chi tiết vào log máy chủ); `GET /api/rules/drafts/[id]` không trả `beforeUnits`/`afterUnits`; CLI in một dòng khi DB được migrate (`--dry-run` cũng vậy, và vẫn có thể migrate DB cũ + điền seed vào DB rỗng; không tạo bản nháp, không sao lưu thay đổi quy tắc); test API tách thành `rules-drafts-api.test.ts` + `rules-drafts-api-flow.test.ts` + `rules-drafts-api-fixtures.ts`.

### Ghi nhận cho phase 04–08
- Sao lưu chạy đồng bộ ngay trong request áp dụng (import/hoàn tác): DB hiện nhỏ nên chấp nhận; nếu DB lớn thì phải chuyển sang nền hoặc cho UI hiện trạng thái chờ.
- Bản sao lưu `before-rules-change-*` bị dọn theo `PDP_BACKUP_KEEP` (cùng nhóm với các bản sao lưu khác): bản trước một lần nhập cũ có thể mất sau vài lần sao lưu; UI không hứa "luôn khôi phục được từ bản sao lưu".
- Câu từ chối do máy chủ trả (`error`) hiện là tiếng Anh, chưa có khóa vi/en: UI phase 04 phải ánh xạ `code` (`DRAFT_NOT_FOUND`, `DRAFT_NOT_OPEN`, `DRAFT_BLOCKED`, `BACKUP_FAILED`, `UNDO_BLOCKED`, `RULES_VERSION_CONFLICT`, `bad-type`, `too-large`, ...) sang câu vi/en và chỉ dùng `error` làm dự phòng.
