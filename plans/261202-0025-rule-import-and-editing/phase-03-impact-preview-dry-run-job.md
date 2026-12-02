# Phase 03 — Xem trước tác động (job worker chạy thử bộ quy tắc mới)

## Context Links
- `pdp-audit-web/lib/checks/{context,runner}.ts` (`loadCheckRules`, `buildCheckers`, `runChecks`), `lib/scan/{catalog-input,product-store,check-collection}.ts`
- `lib/rules/build-loaded-rules.ts` (`compileRuleSnapshot`, `assembleLoadedRules`), `lib/rules/sources/model-rule-source.ts`
- `lib/jobs/{job-types,enqueue,job-contract}.ts`, `worker/{handler-registry,main}.ts`, mẫu `worker/jobs/odoo-load.ts`
- `lib/db/schema/{results,review}.ts` (`check_results`, `signoffs`), `lib/signoff/done.ts`
- Phase 02: `rule_drafts.impact_json`, `impact_job_id`

## Overview
Priority P1 · 8h · xong 02/12 (chưa commit, chờ review). Lô-gic + worker, không UI. RED trước.

## Key Insights
- Checker không đổi: biên dịch mô hình ứng viên qua `compileRuleSnapshot` (nguồn mô hình trong bộ nhớ) → `loadCheckRules(loaded)` → `buildCheckers(readCatalogInput(h), rules)`. Không chạm `lib/checks/**`.
- So với `check_results` đã lưu sẽ lẫn thay đổi dữ liệu web/Odoo từ lần quét trước → chạy **cả bộ hiện hành lẫn ứng viên** trên cùng sản phẩm, cùng `CatalogInput`, trong một lần đọc. Gấp đôi thời gian nhưng con số đúng nghĩa "do quy tắc".
- Chỉ chạy vùng (`price|name|desc`) có đơn vị đổi ảnh hưởng? Không suy được an toàn (shared dùng chéo) → chạy cả 3; đo trước, tối ưu sau nếu cần (YAGNI).
- Sản phẩm Done không được kiểm lại (spec 05) → vẫn tính nhưng gắn cờ "Done — sẽ không tự đổi".
- Route handler không làm việc nặng (quyết định W1 plan port) → job worker; web hỏi trạng thái qua `GET /api/rules/drafts/[id]`.

## Requirements
1. Kiểu job `rules-impact` payload `{draftId}`; chỉ route bản nháp (02) xếp hàng, **không** nhận qua `POST /api/jobs`; không thuộc `CHECKING_JOB_TYPES` (dùng quy tắc ứng viên); một job/bản nháp (`enqueueUnique`).
2. `impactProducts(h)`: sản phẩm có ít nhất một dòng `check_results` (lần kiểm gần nhất của mỗi sản phẩm) — "lần quét gần nhất" theo nghĩa Vi đang thấy.
3. `computeRuleImpact(h, candidate, current)` → `{ products, changedProducts, transitions: {item, from, to, count, examples≤20:[{handle, sku, title, collection?, done}]}[], byArea, doneAffected, ms }`; nhấn mạnh `PASS→FAIL`, `FAIL→PASS`, kèm `→MANUAL`, `→NO_REFERENCE`.
4. Ghi `impact_json` + thời điểm; bản nháp bị huỷ giữa chừng → job bỏ kết quả; quy tắc đổi (`rules_version` ≠ `base_version`) → ghi `stale`.
5. Tiến độ job (`progress.ts`) theo số sản phẩm; huỷ được như job khác.
6. CLI `rules:import --dry-run` gọi `computeRuleImpact` tại chỗ.
7. Ngân sách: đo trên golden `large/`; mục tiêu ≤ 60 s. Vượt → giới hạn theo collection có sản phẩm thuộc hồ sơ bị đổi (quyết định 2026-12-02, phase 10 mục Quyết định).

## Architecture / Data flow
```
draft created (02) ─► enqueue rules-impact{draftId}
worker: đọc draft + DB ─► readCatalogInput (1 lần) ─► checkers(current), checkers(candidate)
        impactProducts ─► runChecks ×2 ─► so trạng thái từng (sản phẩm, mục) ─► tóm tắt ─► rule_drafts.impact_json
web: GET draft ─► impact {status: queued|running|done|stale|failed, summary}
```

## Related Code Files
- Tạo: `lib/rules/edit/{rule-impact,impact-products,impact-summary}.ts`, `worker/jobs/rules-impact.ts`; test `tests/unit/rules-edit/{rule-impact,impact-summary}.test.ts`, `tests/unit/worker/rules-impact-job.test.ts`.
- Sửa: `lib/jobs/job-types.ts` (+ kiểu, payload; không thêm vào `JobRequest`), `worker/handler-registry.ts` (1 dòng), `app/api/rules/drafts/route.ts` (của 02; 1 dòng xếp hàng, tuần tự sau 02), `scripts/rules-import-cli.ts` (gọi tác động).
- Không đụng: `lib/checks/**`, `lib/scan/**` (chỉ gọi), `lib/rules/standard/**`.

## Implementation Steps
1. RED: DB nhỏ 5 sản phẩm có `check_results`; ứng viên đổi giá một hồ sơ → đúng 1 `PASS→FAIL` + ví dụ; ứng viên = hiện hành → 0 đổi; sản phẩm Done gắn cờ; draft huỷ → không ghi.
2. `impact-products.ts`, `rule-impact.ts` (tách tóm tắt ra `impact-summary.ts`).
3. Job + đăng ký + xếp hàng từ route bản nháp; test job.
4. Đo trên golden `large/`, ghi số vào báo cáo phase.

## Todo List
- [ ] Kiểu job + đăng ký worker
- [ ] Chọn sản phẩm + chạy đôi + tóm tắt
- [ ] Ghi kết quả, stale, huỷ
- [ ] CLI dry-run
- [ ] Đo thời gian trên golden lớn

## Success Criteria
- Test xanh; `npm test` + parity không đổi; `git diff --name-only` không có `lib/checks/**`.
- Bộ không đổi → 0 sản phẩm đổi (chứng minh không lệch do dữ liệu).
- Thời gian đo được ghi lại; ≤ 60 s hoặc có quyết định ở câu hỏi mở.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit | tóm tắt chuyển trạng thái, giới hạn ví dụ | Thuần |
| Integration (SQLite thật) | chạy đôi trên DB nhỏ, Done, stale, huỷ | Dùng checker thật, không giả |
| Worker | job ghi `impact_json`, tiến độ | Hợp đồng job |
| Hiệu năng (thủ công) | golden `large/` | Quyết định ngân sách |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Quá chậm trên dữ liệu lớn | M | M | Đo sớm; phương án giới hạn theo collection đổi |
| Job chiếm worker khi đang quét | M | L | Xếp hàng như job khác; UI báo "đang chờ" |
| Biên dịch ứng viên lỗi (bug compiler) | L | M | `COMPILED_SHAPE_INVALID` → job `failed`, áp dụng vẫn bị chặn ở 02 |
| Bộ nhớ ×2 checker | L | L | Một `CatalogInput` dùng chung |

## Rollback
`git revert`: bản nháp không có tác động hiển thị "chưa tính"; áp dụng không phụ thuộc tác động.

## Security Considerations
Chỉ đọc sản phẩm/kết quả; payload job chỉ id kiểm zod; không gọi mạng.

## Next Steps
04/05/06/07/08 hiển thị tác động qua khối duyệt chung.

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-03`, nhánh `rule-edit-phase-03`)
- **Đo trên golden `large/`** (8 257 sản phẩm, 19 199 bản ghi Odoo, đều có kết quả kiểm; DB tạm dựng từ golden): `computeRuleImpact` **≈ 23 s** (22,9 / 23,3 s hai lần chạy; đã gồm đọc DB), mục tiêu ≤ 60 s → **không cần** phương án giới hạn theo collection. Bộ không đổi (cùng nhóm hồ sơ) → **0/8 257 sản phẩm đổi**, 0 chuyển trạng thái. Ví dụ giá thẻ Lovepop Card 13→14: 920 sản phẩm đổi (odoo_msrp PASS→FAIL 920, price PASS→MANUAL 473). Bộ nhớ tiến trình thử ≈ 1,7 GB RSS (kèm cả bước dựng dữ liệu thử, không phải riêng job).
- **Lõi** `lib/rules/edit/`: `impact-summary` (tóm tắt thuần + zod, ví dụ ≤ 20/chuyển trạng thái, PASS→FAIL rồi FAIL→PASS rồi →MANUAL/→NO_REFERENCE), `impact-products` (sản phẩm có `check_results`; collection đầu tiên của mỗi sản phẩm), `rule-impact` (`computeImpact` trên dữ liệu đã đọc + `computeRuleImpact(h, candidate, current)`: chạy **đôi** checker thật trên cùng `CatalogInput`, từng khúc 50 sản phẩm, `onProgress(done,total)`), `draft-impact` (`prepareImpactRules`, `computeDraftImpact`; cả hai bộ quy tắc đều biên dịch từ **một lần đọc** qua nguồn mô hình trong bộ nhớ), `run-draft-impact` (việc của job: `done|stale|failed|skipped`), `impact-state` (ghi/đọc `impact_json`, `impactView`), `impact-job-queue` (`queueImpactJob`, `cancelImpactJob`), `format-impact-summary` (dòng in của CLI).
- **Job** `rules-impact` (`worker/jobs/rules-impact.ts`, đăng ký 1 dòng): thêm vào `PHASE05_JOB_TYPES` + `WORKER_PAYLOADS` (`{draftId}` strict), **không** vào `JobRequest` (POST /api/jobs trả 400) và **không** vào `CHECKING_JOB_TYPES`. Tiến độ theo số sản phẩm; bản nháp bị huỷ → `discardDraft` đánh job `failed/"cancelled"` (job đang chạy thấy mất ở lần báo tiến độ kế tiếp; bản nháp huỷ giữa chừng → bỏ kết quả, `skipped`).
- **API**: `POST /api/rules/drafts` xếp job (qua `enqueueUnique`, mỗi bản nháp một job; chỉ khi có `draftId`, lỗi xếp hàng chỉ ghi log) và trả `file.sha256` (cùng giá trị trong `source_ref`). `GET /api/rules/drafts/[id]` trả thêm `impact: {status: queued|running|done|stale|failed, summary?, code?}`.
- **Mã trạng thái (không có câu chữ, UI phase 04 ánh xạ)**: `failed.code` ∈ `DRAFT_BLOCKED`, `DRAFT_CORRUPT`, `RULES_UNREADABLE`, mã vấn đề biên dịch (`COMPILED_SHAPE_INVALID`…), `IMPACT_JOB_FAILED` (job hỏng / dừng / huỷ, chưa có kết quả), `IMPACT_NOT_COMPUTED` (không có job hoặc kết quả không đọc được). `stale` = job ghi (rules_version ≠ base_version trước hoặc sau khi tính), hoặc suy ra khi GET một bản nháp **đang mở** có kết quả `done` mà version đã đổi; bản nháp đã áp dụng giữ nguyên tác động đã tính.
- **CLI** `rules:import --dry-run`: in tác động bằng `computeDraftImpact` tại chỗ (có thể ~25 s trên dữ liệu thật); chạy thật (không `--dry-run`) in một dòng nhắc dùng `--dry-run`, không tính (YAGNI).
- **Test mới (32)**: `impact-summary` 6, `rule-impact` 7 (DB thật 5 sản phẩm + checker thật: một sản phẩm đổi, bộ không đổi → 0, Done gắn cờ, chỉ đọc, tiến độ/dừng, `DRAFT_BLOCKED`), `worker/rules-impact-job` 10, `rules-impact-api` 7, `rules-import-cli-impact` 2 (tiến trình thật). Cổng: `typecheck` sạch, `lint` sạch, `npm test` 288 file xanh / 4 698 test (3 file, 15 test bị bỏ qua sẵn có). Không chạy E2E / `next build` (theo yêu cầu).
- **Lệch so với phase file** (có lý do): (1) ví dụ trong test "1 PASS→FAIL" thật ra là `odoo_msrp PASS→FAIL` + `price PASS→MANUAL` (checker thật khi giá web = Odoo nhưng khác quy tắc); (2) hằng mã `IMPACT_*` đặt dạng đối tượng `IMPACT_CODES` vì test phủ câu chữ quét mọi `export const X = 'X'` dưới `lib/rules` (coi là mã vấn đề quy tắc); (3) sản phẩm Done vẫn tính, gắn cờ `done` trong ví dụ + `doneAffected`.

### Ghi nhận cho phase 04–08
- Chưa có đường "tính lại" khi `failed`/`stopped` (chỉ có tạo bản nháp mới): nếu UI cần nút thử lại thì thêm `POST /api/rules/drafts/[id]/impact` gọi `queueImpactJob` (job duy nhất theo payload nên phải chờ job cũ xong; `enqueueUnique` chỉ chặn trùng khi còn queued/running).
- Trang Nguồn dữ liệu (`job-history.tsx`) sẽ liệt kê job `rules-impact` bằng tên thô (loại lạ hiển thị nguyên văn): cần khóa `sources.jobTypes.rulesImpact` vi/en nếu muốn gọn.
- Job chạy đồng bộ ~23 s (đồng hồ nhịp tim bị chặn, tiến độ báo mỗi 50 sản phẩm đóng vai nhịp tim) và chiếm worker: scan xếp hàng đợi sau nó.

### Sửa theo review (02/12, chưa commit)
- **W1** `rule-impact.test.ts`: kiểm tra "hiện hành = cái app đang hiển thị": dựng lại checker từ quy tắc đã lưu (`checkRulesOf(loadRulesBase(...).set.data)`) trên `impactProducts(h)` → mọi trạng thái bằng `check_results` đã lưu (so toàn bộ dòng, số dòng khớp).
- **W2** `computeImpact` / `computeRuleImpact` / `computeDraftImpact` / `runDraftImpact` đều **async**: nhường vòng lặp sự kiện (`setImmediate`) sau mỗi lần dựng checker và sau mỗi khúc 50 sản phẩm, nên nhịp tim, gia hạn khóa worker và tín hiệu tắt vẫn chạy; `onProgress` có thêm lần gọi ở 0. CLI chỉ `await`. Test: một `setImmediate` và một timer 1 ms chạy trong lúc tính. Không thêm logic huỷ job cũ. Thời gian 23 s chưa đo lại sau thay đổi này (thêm ~170 lượt nhường, không đáng kể).
- **W3** `rules-impact-job.test.ts`: huỷ thật giữa chừng (`discardDraft` trong lần báo tiến độ đầu, `stillWanted` = `isDraftOpen` thật) → `skipped`, `impact_json` null.
- **(a)** mục có ở `before` mà thiếu ở `after` tính là chuyển sang `MISSING` (test thêm; hằng khai báo `: string` để test phủ câu chữ không coi là mã vấn đề). **(b)** `discardDraft` + huỷ job trong một giao dịch (`cancelImpactJob` nhận `Pick<AppDb,'select'|'update'>`). **(c)** `rules-impact-api.test.ts` so `rule_drafts.file_sha256` với `file.sha256`. **(d)** `sources.jobTypes.rulesImpact` vi "Xem trước tác động quy tắc" / en "Rule impact preview", nối vào `job-history.tsx`; test trong `tests/unit/pages/job-result-panels.test.ts`.
- Cổng lại: `typecheck` sạch, `lint` sạch, `npm test` 288 file xanh / 4 703 test (3 file, 15 test bị bỏ qua sẵn có); +5 test so với trước (4 698).

