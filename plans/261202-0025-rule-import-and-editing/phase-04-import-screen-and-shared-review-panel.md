# Phase 04 — Màn nhập tệp `/rules/import` + khối duyệt dùng chung

## Context Links
- Quy trình trang: `plans/261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md` §1–§9 (cổng `ok`/`bỏ N`, probe, §8 i18n, §9 gợi ý trang); `pdp-audit-web/DESIGN.md`; `docs/design-system.md`
- Trang đã dựng (UI 10): `app/(pages)/rules/page.tsx`, `components/features/rules-reports/{rules-viewer,rule-issue-lines,rule-issues-panel,rules-state-banner}.tsx`, `rule-issue-view.ts`
- Component chung: `components/ui/{button,dialog,toast,empty-state}.tsx`, `components/features/shared/api-client.ts`, mẫu tải lên ở `components/features/sources/**`
- API phase 02 (`/api/rules/drafts*`, `/api/rules/export`), tác động phase 03, khoá câu phase 01

## Overview
Priority P1 · 10h · completed. Phase trang: chạy ở main session qua skill `evon:ui-ux` (cổng đề xuất). Dựng **khối duyệt dùng chung** (lỗi, khác biệt, tác động, xác nhận) mà 05–08 dùng lại.

## Key Insights
- Luồng một chiều, từng bước rõ: Chọn tệp → Kiểm tra (toàn tệp, tất cả hoặc không) → Lỗi **hoặc** Khác biệt + Tác động → Xác nhận có lý do → Xong (đường tới lịch sử + nút Hoàn tác).
- Lỗi: câu tiếng Việt (khoá `ruleIssues.*`) + vị trí `product-types/lovepop-card › price.prices.non_license` + dòng kỹ thuật chép được (nút "Chép") + "Tải báo cáo lỗi" (tệp `.txt` dựng ở client từ danh sách lỗi, không lưu server).
- Khác biệt theo hồ sơ/nhóm: thẻ Thêm/Sửa/Xoá + số; mở từng đơn vị thấy `cũ → mới` theo đường dẫn. Xoá (tệp `full`) nổi bật màu cảnh báo + đếm.
- DESIGN.md "không viết chữ mới" là luật của đợt dựng lại; đây là tính năng mới → chữ mới qua `messages/{vi,en}/rulesEdit.json`, không chứa "Python"/"1:1" (guard phase 01).
- An toàn dữ liệu khi probe: skill bấm nút → **luôn** chạy trên bản chép thư mục dữ liệu dev (`cp -R <dev> <scratch>`; `PDP_DATA_DIR=<scratch>`), xoá sau phiên; không bao giờ DB của Vi.

## Requirements
1. Route `/rules/import` (metadata qua `generateMetadata`); nút vào từ `/rules` header: "Nhập tệp quy tắc", "Tải bộ quy tắc hiện tại" (`/api/rules/export`), "Tải lược đồ" (`/api/rules/schema`), "Hướng dẫn viết tệp" (`/guide/rule-file`, phase 09; ẩn tới khi có).
2. Chọn tệp: kéo thả + nút; chỉ `.json`; báo cỡ tối đa; tệp quá cỡ/sai kiểu báo ngay ở client và server.
3. Khối duyệt chung `components/features/rules-edit/review/`:
   - `issue-list.tsx` (nhóm theo đơn vị, câu + vị trí + nút chép + đường tới ô trên trang xem);
   - `issue-report-download.ts` (dựng nội dung báo cáo: tên tệp, sha256, thời điểm, từng lỗi 3 dòng);
   - `diff-summary.tsx` + `unit-diff-detail.tsx` (Thêm/Sửa/Xoá, `cũ → mới`, giá trị dài thu gọn);
   - `impact-panel.tsx` (hỏi trạng thái 2 s/lần tới `done|stale|failed`; số sản phẩm đổi, bảng chuyển trạng thái, ví dụ có đường tới sản phẩm, cờ Done; `stale` → nút "Kiểm lại");
   - `confirm-change-dialog.tsx` (lý do bắt buộc, tóm tắt số đổi, nút "Áp dụng"; lỗi `RULES_VERSION_CONFLICT` → câu + nút mở lại).
4. Thành công: toast + khối "Đã nhập: bộ #N, X đơn vị đổi" + đường `/rules/history?set=N`.
5. Trạng thái rỗng/tải/lỗi đủ (§9: mô tả trang + bước tiếp).
6. Bàn phím đầy đủ, focus vào khối lỗi sau kiểm tra, `aria-live` cho tiến độ tác động.

## Architecture / Data flow
```
ImportPage(server) ─► ImportFlow(client: state machine idle→checking→invalid|review→applying→done)
  checking: POST /api/rules/drafts (multipart) ─► {draftId, canApply, blocking, warnings, diff}
  review:   DiffSummary + ImpactPanel(GET /api/rules/drafts/[id] poll) + ConfirmChangeDialog
  applying: POST /api/rules/drafts/[id]/apply {reason} ─► {changeSetId}
  huỷ:      DELETE /api/rules/drafts/[id]
```

## Related Code Files
- Tạo: `app/(pages)/rules/import/page.tsx`, `components/features/rules-edit/import/{import-flow,import-file-picker,import-result}.tsx`, `components/features/rules-edit/review/{issue-list,diff-summary,unit-diff-detail,impact-panel,confirm-change-dialog}.tsx`, `components/features/rules-edit/review/{issue-report-download,draft-api-client,import-flow-state}.ts`, `messages/{vi,en}/rulesEdit.json` (điền), `tests/unit/rules-edit-ui/{import-flow-state,issue-report-download}.test.ts`, `tests/e2e/rules-import.spec.ts`, `tests/e2e/fixtures/rules-import/{valid-partial,invalid-price,full-removes-one}.json`.
- Sửa: `app/(pages)/rules/page.tsx` (chỉ khối nút đầu trang), `tests/e2e/accessibility.spec.ts` (+1 URL, tuần tự).
- Không đụng: `lib/**`, `app/api/**` (thuộc 02/03), `components/{ui,shell,data-table}/**`, `components/features/rules-reports/**` trừ không gì.

## Implementation Steps
1. §1 page-phase-procedure: dev server trên **bản chép** dữ liệu dev.
2. RED unit: máy trạng thái (`import-flow-state.ts`) + nội dung báo cáo lỗi.
3. Dựng khung chức năng tối thiểu (không style) để luồng chạy được → RED E2E: tệp hợp lệ → khác biệt → tác động → xác nhận → lịch sử có bộ "Nhập từ file"; tệp lỗi → câu tiếng Việt + vị trí + tải báo cáo; tệp `full` thiếu 1 hồ sơ → hiện "Xoá 1".
4. Chạy skill (§2 lệnh mẫu, file sở hữu ở trên) → cổng → dựng → probe ≤ 3 vòng.
5. §8 chữ qua `rulesEdit` (commit riêng), §9 mô tả + bước tiếp.
6. Kiểm §5; axe.

## Todo List
- [ ] Máy trạng thái + báo cáo lỗi (unit)
- [ ] Khối duyệt chung (lỗi, khác biệt, tác động, xác nhận)
- [ ] Trang nhập + nút ở `/rules`
- [ ] E2E 3 kịch bản + axe
- [ ] Cổng skill + probe + §8 + §9

## Success Criteria
- `rules-import.spec.ts` xanh 3 kịch bản; axe 0 serious/critical ở `/rules/import` (trạng thái đầu, lỗi, duyệt).
- Không chữ hiển thị chứa "Python"/"1:1" (guard + kiểm E2E nội dung trang).
- Probe: danh sách `P` trống hoặc có lý do; ảnh 375/768/1280/1920.
- `git diff --name-only` không có `lib/**`, `app/api/**`.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit | máy trạng thái, báo cáo lỗi | Lô-gic client thuần |
| E2E (Playwright, DB E2E riêng) | 3 luồng nhập đầy đủ qua API thật + worker | Luồng người dùng thật, ghi DB thật của test |
| axe | 3 trạng thái trang | WCAG AA |
| Probe skill | dáng, tràn, tương phản | Cổng UI |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Probe/skill ghi vào dữ liệu dev | M | M | Bản chép dữ liệu mỗi phiên; xoá sau |
| Khác biệt quá dài (tệp full, nhiều lá) | M | L | Thu gọn theo đơn vị, mở dần; > 200 lá → "xem thêm" |
| E2E phụ thuộc worker cho tác động | M | L | E2E chạy worker như `odoo-upload.spec`; chờ `done` có hạn |

## Rollback
`git revert` commit dáng/chữ của route; API ở 02 vẫn dùng được qua CLI.

## Security Considerations
Client không đọc nội dung tệp để quyết định (server kiểm); báo cáo lỗi dựng từ dữ liệu server, không chèn HTML (React escape); không giữ tệp trong `localStorage`.

## Next Steps
05/06/07/08 dùng `components/features/rules-edit/review/**` (chỉ dùng, sửa lỗi bằng commit riêng).

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-04`, nhánh `rule-edit-phase-04`, nền main 43eb0bf)
- **Dựng theo đề xuất đã duyệt** (`phase-04-ui-gate-proposal.md` dòng 1–10, Q1–Q5): trang `/rules/import` (4 bước trong một `<ol>`, bước chưa tới là một dòng), khối duyệt dùng chung `components/features/rules-edit/review/**`, hai nút ở đầu `/rules` (prop `actions` tùy chọn của `RulesPageFrame`), phần "Nhập tệp quy tắc" ở `/guide/rules` (vi+en), sửa 3 câu "chỉ xem" (`rules.description`, `guide.screens.rules`, `purpose.what`). Không chọn mục 3b nào.
- **Quyết định đã duyệt thể hiện trong code**: Áp dụng khóa khi tác động `queued/running/stale`, mở khi `done/failed` (failed có dòng cảnh báo trong hộp xác nhận); không nút Hoàn tác, không câu hứa hoàn tác; không toast khi nhập xong (chỉ toast cho "Sao chép"); không gõ lại từ khóa khi tệp `full` xóa hồ sơ (nút đỏ "Áp dụng và xóa N hồ sơ").
- **Theo review phase 03**: câu tác động nói rõ "so bộ quy tắc mới với bộ quy tắc đang dùng, không so với kết quả đang lưu; kết quả trên màn hình chỉ đổi sau khi quét/kiểm tra lại"; `failed` + `IMPACT_NOT_COMPUTED` hiện thông báo trung tính "Chưa đo ảnh hưởng" (không phải lỗi); mọi mã (`DRAFT_BLOCKED, DRAFT_CORRUPT, RULES_UNREADABLE, COMPILED_SHAPE_INVALID, IMPACT_JOB_FAILED, IMPACT_NOT_COMPUTED`, apply: `RULES_VERSION_CONFLICT, DRAFT_BLOCKED, DRAFT_NOT_OPEN, NOTHING_TO_APPLY, BACKUP_FAILED`, tải lên: `bad-type, too-large, empty, not-utf8, RULES_UNREADABLE`, 411/400) có câu vi/en trong `rules-edit.json`, không khai báo `export const X = 'X'` dưới `lib/rules`; "Kiểm lại tệp" gửi lại đúng đối tượng `File` đang giữ trong state rồi `DELETE` bản nháp cũ.
- **Lệch so với đề xuất / phase file** (có lý do): (1) hình dạng API theo code thật: `sha256` đã có trong `file`; `old/new` của lá vắng khi không có giá trị (zod 4: `z.unknown().optional()` — E2E bắt được lỗi này, đã có test hợp đồng); `GET` có `now.stale` nên bản nháp lệch phiên bản cũng tính là `stale`; (2) KHÔNG sắp lại các dòng chuyển trạng thái ở client — server (`impact-summary.ts`) đã sắp Đạt→Lỗi, Lỗi→Đạt, →Kiểm thủ công, →Thiếu tham chiếu; client chỉ cắt 20 dòng/5 ví dụ; (3) bảng lá của đơn vị là danh sách lưới (Cũ trên Mới dưới `sm`, tiêu đề cột từ `sm`) thay vì `<table>`; (4) bước "Không có gì để đổi" không thêm nút "Chọn tệp khác" thứ hai (nút ở bước 1 ngay phía trên làm việc đó); (5) khóa chữ trong guide: `import.columns.colItem…` (không có `impactTable` trong đường khóa, khớp mã `guide-screen-*`); guide không được chứa ".json" (guard `message-catalog-parity`) nên viết "tệp JSON"; (6) tên mục `rules.history.*` và `rules.recent.wholeUnit` dùng lại, thêm khóa `check.reviewed`, `issue.group`/`picker.chosen` dùng thẻ `<mono>/<cut>` (next-intl không nhận phần tử React làm đối số thường); (7) `vitest.required.ts` thêm glob `tests/unit/rules-edit-ui/**` (thư mục test mới theo đề xuất §5); (8) gỡ `diff.heading` (không dùng).
- **Test mới**: `tests/unit/rules-edit-ui/` 10 file (trạng thái luồng, kiểm tệp client, báo cáo lỗi, view-model tác động/khác biệt, ánh xạ lỗi apply, poll tác động, panel tác động tĩnh, luồng `ImportFlow` với fetch giả, **hợp đồng với route thật + worker thật**), `tests/unit/ui/confirm-change-dialog.test.ts`, `tests/unit/pages/rules-import-page.test.ts`; E2E `tests/e2e/rules-import.spec.ts` (4 kịch bản: hợp lệ + hoàn quy tắc về gốc, tệp lỗi, `full` xóa 1 hồ sơ, axe + 375 px) + `tests/e2e/support/rules-import-files.ts`; `accessibility.spec.ts` thêm `/rules/import`.
- **Cổng**: `typecheck` sạch; `lint` sạch; `i18n:scan` trên file sở hữu sạch; `npm test` 300 file xanh / 4 791 test (3 file, 15 test bỏ qua sẵn có; nền phase 03: 288 / 4 703); `npm run build` xanh (có `/rules/import`); E2E `rules-import` + `rules-browser` + `accessibility` + `guide-screens` 51 xanh; E2E đủ `npm run test:e2e` 69 xanh (lần cuối), E2E DB riêng, `E2E_PYTHON_DB` = golden copy. `git diff --name-only` không có `lib/**`, `app/api/**`, `worker/**`, `scripts/**`, `components/{ui,shell,data-table,status,jobs,media}/**`, `components/features/shared/**`.
- **Chưa có ảnh probe** (không có trình duyệt MCP): main session cần xem 375/768/1280/1920 vi+en: đầu trang, lỗi (nhiều lỗi/`--stress`), duyệt (+ tệp full), hộp xác nhận, Xong; chú ý bước chưa tới thu một dòng, ba thẻ Thêm/Sửa/Xóa ở 375, bảng tác động cuộn ngang trong `ScrollFadeRegion`, nút chip có icon.
- **Ghi nhận cho phase sau / review**: (a) **một lần chạy E2E đủ (3 lần) kịch bản 4 chờ tác động mãi và trang hiện "Chưa đo ảnh hưởng" (`IMPACT_NOT_COMPUTED`) cho bản nháp mới tạo**; hai lần sau xanh, không tái hiện được. Nghi: job không được xếp hàng (`queueImpactJobSafely` nuốt lỗi) hoặc bản ghi tác động đọc không được; UI xử lý đúng thiết kế (trung tính + "Kiểm lại tệp", Áp dụng vẫn mở) và spec E2E bấm "Kiểm lại tệp" một lần nếu gặp. Nếu muốn chắc thì xem log máy chủ `[rules impact] could not queue` ở phase 03; (b) job tác động ~5 s trên DB E2E, ~23 s trên dữ liệu lớn; (c) `ImportStepPanel` là bản mượn của `StepPanel` (gộp vào shared khi có trang thứ ba); (d) phase 05–08 dùng lại `IssueList`, `DiffSummary`, `ImpactPanel`, `ConfirmChangeDialog` (nhận props thuần), `draft-api-client.ts` (chỉ có `postRulesFile`, `getDraftState`, `applyDraft`, `discardDraft`: thêm hàm gửi sửa tay khi cần).

### Sửa theo review (02/12, chưa commit)
- **A. Lỗi phase 03 (tách thành commit `fix(rules)` riêng)**: `GET /api/rules/drafts/[id]` — bản nháp **mở**, `impact_json` null và job không có (không có id, mất dòng job, hoặc job `done` mà không ghi kết quả) → xếp lại job và trả `queued` (`requeueUnmeasured`); KHÔNG xếp lại khi kết quả lưu đọc không được hoặc job `failed` (tránh lặp). `queueImpactJobSafely` giờ `async`: thử 3 lần, nghỉ 50/100 ms, cuối cùng ghi `console.error` và để bản nháp cho `GET` chữa. `recordImpact` kiểm bản ghi bằng schema `Stored` ở **dạng đọc lại sau JSON** trước khi ghi → tóm tắt sai làm job hỏng (`IMPACT_JOB_FAILED`) thay vì "chưa tính". Test: `rules-impact-self-heal.test.ts` (mất id / mất job / job done không kết quả / không lặp / kiểm khi ghi), `rules-impact-queue-retry.test.ts`; `rules-impact-api.test.ts` sửa một dòng (không job → `queued`).
- **B (phase 04)**: W1 xóa khóa chết `guide.screens.rules`, sửa `workflow.side.rules` (+ test `guide-screen-map-keys`); W2 focus chỉ chuyển khi phase trước là `checking` (giữ focus `done`), không cướp focus của hộp xác nhận (test theo dõi lời gọi `focus`); W3 báo "Đang lâu hơn thường lệ" sau 90 s chờ (Banner xám + "Kiểm lại tệp", Áp dụng vẫn khóa; test giờ giả); W4 `awaitImpact` FAIL khi gặp "Chưa đo ảnh hưởng", undo luôn chạy từ số bộ thay đổi trong `finally`, `describe.configure` timeout 150 s, tách spec: `rules-import.spec.ts` + `rules-import-refused.spec.ts` + `support/rules-import-page.ts`, tách `import-flow` test thành `-choose/-review/-edges` + `-test-kit`; W5 `gap-1`. Thêm: DELETE `keepalive` khi rời trang với bản nháp chưa áp dụng (unmount + `pagehide`); "Bỏ tệp này" chỉ về bước chọn khi DELETE thành công (404 coi như đã mất), lỗi khác giữ màn hình + câu báo; tệp trình duyệt không đọc được nữa (đọc thử 1 byte bằng `FileReader`) → `picker.problem.unreadable`; bỏ chữ "bản nháp/draft" khỏi chữ hiển thị; thêm hàng guide cho "Chưa đo ảnh hưởng" và "Đang lâu hơn thường lệ"; thu hồi Blob URL sau 1 s.
- **Cổng**: typecheck, lint, i18n:scan sạch; `npm test` 305 file xanh / 4 807 test (3 file, 15 bỏ qua); build xanh; E2E rules-import + rules-import-refused + rules-browser + accessibility + guide-screens 51 xanh; E2E đủ 69 xanh.
