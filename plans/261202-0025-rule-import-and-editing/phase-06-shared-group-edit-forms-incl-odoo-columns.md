# Phase 06 — Sửa tay 8 nhóm cấu hình chung (gồm bảng cột Odoo)

## Context Links
- Schema: `pdp-audit-web/lib/rules/standard/schemas-shared.ts` (`SHARED_UNIT_NAMES`, `SHARED_UNIT_SCHEMAS`), `lib/rules/decision-schema.ts` (`TextItem`)
- Kiểm chéo: `lib/rules/standard/{validate-shared-units,validate-references,validate-word-lists-and-decisions}.ts` (cột Odoo bắt buộc `record_id` + 2 cột thành phần chặn, còn lại cảnh báo; trùng header; ngày mùa vụ; trùng parent), `lib/sources/odoo-parse.ts` (`OdooColumnError`)
- Trang xem (UI 10): `app/(pages)/rules/shared/page.tsx`, `components/features/rules-reports/{shared-unit-section,shared-value,shared-value-view,shared-units-view-model}.tsx|ts`
- Phase 05 `components/features/rules-edit/fields/**`; khối duyệt 04; `page-phase-procedure.md`

## Overview
Priority P2 · 12h · completed. Phase trang. Một route sửa cho cả 8 nhóm, mỗi nhóm một khối form riêng dựng từ `fields/**`.

## Key Insights
- 8 nhóm khác dáng: `thresholds` (số), `title-keywords` (danh sách đối tượng keyword/status/reason), `naming` (bộ mẫu `pattern_sets` theo khoá + danh sách từ), `spelling` (danh sách từ dài), `recipients` (danh sách có khoá), `odoo-columns` (bảng field → header), `seasons` (`occasions` + `excluded`, ngày `fixed|range|rule`), `collection-children` (parent → danh sách handle). Hầu hết quy về **danh sách đối tượng có khoá** + **danh sách từ** → `keyed-list-table` + `word-list-editor` của 05.
- Thứ tự danh sách là ngữ nghĩa (regex từ khoá, thứ tự bubble) → kéo đổi thứ tự ghi một thay đổi cả danh sách (quyết định controller plan quy tắc).
- Xoá một khoá chung đang được dùng → `CATALOG_PARAM_DANGLING` / `UNKNOWN_PATTERN_SET` ở đơn vị khác: `validateUnitChange` trả cả lỗi qua `related` → hiện ở khối lỗi chung kèm đường tới hồ sơ bị ảnh hưởng.
- Cột Odoo: lỗi ở đây làm hỏng **nạp Odoo** (không chỉ kiểm tra) → tác động chưa đo được việc nạp; thêm cảnh báo cứng trên khối: "Đổi cột ảnh hưởng lần nạp Odoo kế tiếp", đánh dấu cột bắt buộc lấy từ danh sách trong validator (không chép tay).
- `spelling` có thể dài (hàng nghìn từ): danh sách ảo + tìm; khác biệt theo từ thêm/bớt.

## Requirements
1. Route `/rules/shared/[unit]/edit` (`unit` ∈ 8 tên, khác → 404); nút "Sửa" trên mỗi khối trang `/rules/shared` (1 dòng `shared-unit-section.tsx`).
2. Form mỗi nhóm (khối riêng, < 200 dòng/file): thresholds · title-keywords · naming · spelling · recipients · odoo-columns (bảng 2 cột, cột bắt buộc có dấu, header trùng báo ngay sau kiểm) · seasons (occasion + kiểu ngày, `excluded`) · collection-children.
3. `decision` cho nhóm và cho từng mục (khi schema có).
4. Kiểm, khác biệt, tác động, xác nhận lý do, `expectedVersion`, xung đột: như phase 05 (cùng khối duyệt, nguồn `ui`).
5. Không cho xoá cả nhóm (schema: nhóm chung không xoá được — `validateUnitChange` đã từ chối).
6. Đổi thứ tự bằng kéo thả **và** nút lên/xuống (bàn phím).

## Architecture / Data flow
```
page(server): loadAllRules → giá trị nhóm + rules_version + descriptors(kind) ─► SharedUnitEditor(kind)
  kind → khối form tương ứng (map tĩnh) ─► fields/** ─► giá trị nhóm
  kiểm/nháp/áp dụng: như 05 (POST /api/rules/drafts {unit:'shared/<name>', value, baseVersion})
```

## Related Code Files
- Tạo: `app/(pages)/rules/shared/[unit]/edit/page.tsx`, `components/features/rules-edit/shared-units/{shared-unit-editor,thresholds-form,title-keywords-form,naming-form,spelling-form,recipients-form,odoo-columns-form,seasons-form,collection-children-form}.tsx`, `components/features/rules-edit/shared-units/{shared-form-model,odoo-required-columns}.ts`, `messages/{vi,en}/rulesSharedEdit.json`, `tests/unit/rules-edit-ui/shared-form-model.test.ts`, `tests/e2e/rules-shared-edit.spec.ts`.
- Sửa: `components/features/rules-reports/shared-unit-section.tsx` (nút), `tests/e2e/accessibility.spec.ts` (+2 URL: thresholds, odoo-columns).
- Không đụng: `lib/**`, `app/api/**`, `components/features/rules-edit/{fields,review}/**` (dùng; lỗi → báo chủ 05/04, sửa commit riêng).

## Implementation Steps
1. RED unit `shared-form-model`: khứ hồi 8 nhóm thật (`rules-seed.json`) == gốc; đổi thứ tự giữ nguyên mục.
2. `odoo-required-columns.ts` đọc danh sách từ validator (export nếu chưa có → báo, đó là 1 dòng ở lib; nếu cần, làm trong phase 01/02 trước — kiểm khi bắt đầu).
3. Khối form từng nhóm → RED E2E: sửa ngưỡng; xoá cột `record_id` → lỗi chặn dưới ô; header trùng → lỗi; xoá `pattern_set` đang dùng → lỗi kèm hồ sơ bị ảnh hưởng; đổi thứ tự từ khoá → khác biệt "đổi thứ tự".
4. Skill: cổng → dựng (--stress cho spelling) → probe trên bản chép → §8 → §9.
5. Kiểm §5 + axe.

## Todo List
- [ ] Mô hình form khứ hồi 8 nhóm
- [ ] 8 khối form + trình sửa chung
- [ ] Cột Odoo: cột bắt buộc, cảnh báo nạp Odoo
- [ ] Đổi thứ tự bàn phím + kéo thả
- [ ] E2E + axe + cổng skill

## Success Criteria
- Khứ hồi 8/8; E2E 5 kịch bản xanh; axe 0 serious/critical; spelling 5k từ cuộn mượt (probe stress).
- Sau khi sửa cột Odoo hợp lệ: `odoo-upload.spec.ts` vẫn xanh (nạp đọc cột từ CSDL).

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit | khứ hồi, đổi thứ tự | Không mất dữ liệu |
| E2E | 5 kịch bản + `odoo-upload.spec` hồi quy | Cột Odoo ảnh hưởng nạp thật |
| axe | 2 nhóm đại diện (bảng, danh sách) | WCAG AA |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Sửa cột Odoo làm hỏng nạp kế tiếp | M | H | Lỗi chặn với cột bắt buộc; cảnh báo cứng; hoàn tác (08) |
| Spelling dài làm chậm form | M | L | Danh sách ảo; khác biệt theo từ |
| Danh sách cột bắt buộc chép tay lệch validator | L | M | Đọc từ export của validator, có test |

## Rollback
`git revert` route; dữ liệu đã sửa hoàn tác ở 08.

## Security Considerations
Như 05. Header cột Odoo chỉ dùng để so chuỗi khi đọc Excel, không thành công thức/đường dẫn.

## Next Steps
07 (giá trị `occasion`/`recipient` mới có đường tới nhóm tương ứng); 10 docs.

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-06`, nhánh `rule-edit-phase-06`, nền c81921d = phase 01–05)
- **Dựng theo đề xuất đã duyệt** (`phase-06-ui-gate-proposal.md`: 25 dòng ✓, năm câu trả lời theo đề xuất, không chọn mục 3b nào). Route `/rules/shared/[unit]/edit` (8 nhóm; tên lạ → 404), nút "Sửa" ở mỗi khung của `/rules/shared`, 8 form, phần "Sửa cấu hình chung" ở `/guide/rules`.
- **Giai đoạn 1 (refactor, behavior-neutral)**: `review/draft-api-client.ts` export `call` + `parsed`; `profile/profile-rules-api.ts` import thay cho bản lặp (đã so hai thân hàm từng chữ trước khi xóa: giống hệt, 23 dòng). Test phase 05 giữ nguyên xanh.
- **Giai đoạn 2 (lib A)**: `REQUIRED_ODOO_FIELDS` export (1 từ) + test (`validate-shared-unit-rules`: danh sách = `record_id` + `ODOO_COMPONENT_FIELDS`, validator chặn đúng từng trường khi thiếu cột). RED trước (undefined). Bỏ `odoo-required-columns.ts` của spec.
- **Giai đoạn 3 (lib B)**: `formFieldDescriptors` đi vào nhánh mảng của `anyOf [array, null]` (3 dòng): thêm `recipients[].words[]`, `occasions[].exclude_keywords[]`, `parents[].children[]` + `.handle/.label/.decision.*`. Test RED trước (`form-field-descriptors`). Hồ sơ sản phẩm không có mảng `null` nên `profile-covers-descriptors` giữ xanh.
- **Mô hình thuần** (`shared-units/*-model.ts`, 8 file + `shared-form-parts.ts` + `shared-form-model.ts` bảng đăng ký): khứ hồi 8/8 từ `rules-seed.json` (`toValue(toForm(v))` == `v`) + giữ khóa vắng / `null` / `[]` (kiểu `Presence`), từ có quyết định, thứ tự, ngày của dịp (ba ô, giữ cả ba), `range` hai ô. Test `shared-form-model` (18).
- **Dòng lồng (dòng 4)**: `rowsOf(list, make, parent?)` cho mã `i1.0`; `newRid(parent?)` cho `i1.n5`; `RowIndex.lists` tra thêm theo `<đường dẫn>#<mã dòng cha>`. Test `nested-row-ids` (RED trước): cùng từ ở hai dịp, từ trong bộ mẫu (bản đồ), danh sách lồng.
- **ListEditor (dòng 5)**: ba tùy chọn, mặc định tắt (test phase 05 không đổi): `compact` (một dòng; `'lines'` cho bảng cột Odoo và bubble con), `search` (ô tìm khi >20 dòng; `hidden`, không xóa; dòng có lỗi luôn hiện; "Không có dòng nào khớp."), `summary` (`<details>`, tự mở khi có lỗi, dòng thêm mới mở sẵn). File mới `fields/list-row.tsx`, `fields/compact-text-box.tsx`; `TextRow.decision?`. Test `list-editor-modes` (7).
- **Test mới** (RED trước cho lib và mô hình; còn lại cùng lúc với mã): `nested-row-ids` 5, `list-editor-modes` 7, `shared-form-model` 18, `shared-covers-descriptors` 9 (mọi đường dẫn schema của 8 nhóm có ô; không ngoại lệ), `shared-editor-flow` 10 + `shared-odoo-and-naming-flow` 7 (một file 17 test, tách vì quá 200 dòng), `shared-api-contract` 18 (route thật + worker thật: `check:true` cả 8 nhóm = "chưa đổi gì"; `null` bị từ chối; thiếu `record_id` chặn; header trùng **chặn** vì đã qua ngày chuyển; xóa bộ mẫu `pack` chặn ở 9 hồ sơ; xóa `min_paragraph_words` / `wreath_new_min` chỉ cảnh báo ở quy tắc danh mục; đường dẫn lỗi rơi đúng dòng, kể cả danh sách lồng; 409 cả khi `check`), `pages/rules-shared-pages` 13 (header, trail, axe jsdom 0 serious ở cả 8 nhóm, 404, nút ở `/rules/shared`, loader), +1 `form-field-descriptors`, +1 `validate-shared-unit-rules`. E2E `rules-shared-edit.spec.ts` (4 kịch bản) + `rules-shared-edit-long-forms.spec.ts` (kịch bản 5; tách vì quá 200 dòng) + `support/rules-shared-page.ts`; `accessibility.spec.ts` +2 URL (`thresholds`, `odoo-columns`).
- **Xác nhận F4 (con số tác động)**: `CheckRules` (`lib/checks/context.ts`) không có cột Odoo, mùa vụ, bubble nhập tay; E2E `odoo` cho thấy khối tác động hiện "Không sản phẩm nào đổi kết quả" (không ẩn) kèm ghi chú.
- **Cổng**: `typecheck` sạch; `lint` sạch; `i18n:scan` (rules-edit, rules-reports, guide, `app/(pages)/rules`) sạch; `npm test` 330 file xanh + 3 bỏ qua / 5 049 test xanh + 15 bỏ qua (nền phase 05: 322 / 4 960; +89 test); `npm run build` xanh (route mới `ƒ /rules/shared/[unit]/edit`); E2E `rules-shared-edit` + `rules-profile-edit` + `rules-import*` + `rules-browser` + `odoo-upload` + `accessibility` + `guide-screens` **67 xanh** (3,3 phút); `npm run test:e2e` đủ **84 xanh** (3,7 phút; nền phase 05: 76 → +5 kịch bản mới, +2 axe, +1 kịch bản của review phase 05), DB E2E riêng, `E2E_PYTHON_DB` = golden copy. `git diff --name-only`: `lib/**` đúng hai file giai đoạn 2–3, không có `app/api`, `worker`, `scripts`, `lib/checks/**`.
- **Lệch so với đề xuất / phase file** (có lý do): (1) **Xem thay đổi không bị khóa khi có lỗi chặn** (dòng 20 ghi "khóa"): giữ hành vi phase 05, bấm thì server từ chối, form không vào bước duyệt và nhảy tới lỗi đầu; lý do: nút khóa không nói được vì sao, và hai form phải giống nhau. Chỉ khóa khi chưa đổi gì, xung đột, tên bộ mẫu lặp. (2) Thêm vào `fields/**` ngoài danh sách dòng 5: `ListRowControls.removable` (dòng bắt buộc không có Xóa), `ListEditor.renderAdd` (ô chọn trường cho "Thêm cột"), `compact: 'lines'`, và **id duy nhất** (`useId` cho tiêu đề danh sách, mã dòng trong id lỗi của dòng): danh sách nằm trong dòng của danh sách khác lặp id theo từng dòng, axe bắt `duplicate-id`. (3) Khóa chữ `list.search` / `list.noMatch` nằm ở `rulesProfileEdit.list` (component dùng chung đọc namespace đó), không ở `rulesSharedEdit` như bảng §4. (4) "Thêm cột" của Odoo chọn trong **25** trường (`ODOO_RECORD_FIELDS` 23 + 2 trường thành phần), vì `ODOO_RECORD_FIELDS` thiếu hai trường thành phần mà seed có; danh sách bắt buộc vẫn lấy từ `REQUIRED_ODOO_FIELDS` qua loader (không import validator vào bó client). (5) Crumb: nhóm là mục cuối (không link, theo quy tắc của `PageHeader`); mục "Cấu hình chung" trỏ về khung của nhóm (`/rules/shared#shared-<tên>`). (6) Guide: `seConflict` là trạng thái (không phải khối); trạng thái Odoo tên `seOdooWarning` (khác id với khối `seOdoo`). (7) Từ có quyết định: lỗi riêng của phần quyết định rơi vào ô từ (descriptor không đi vào `{value, decision}`), không dưới từng ô của hộp quyết định. (8) E2E kịch bản 2 đổi **ghi chú** của cột `tags` (không đổi header: header không có trong file Excel làm file tải lên bị từ chối) rồi tải lên một file Odoo hợp lệ ngay trong spec; `odoo-upload.spec` xếp trước spec này theo tên file nên không thể "chạy lại sau". Kịch bản 4 (đổi thứ tự) không áp dụng, chỉ xem thay đổi. (9) Tệp rỗng cho nhóm chưa có trong quy tắc: loader trả `{}` (form lưu sẽ ghi nhóm đó).
- **Không làm** (đã duyệt): kéo thả, "Dùng bởi N hồ sơ", ô tick "đã so với file Odoo", thêm quyết định cho từng từ, dán nhiều từ, tên khóa tiếng Anh, đổi tên bộ mẫu, Mở/Gập hết, cho gõ tên trường Odoo.
- **Chưa thấy bằng mắt** (không có trình duyệt MCP; không probe stress 277 + 1 000 từ trong trình duyệt): xem tay 375 / 768 / 1280 / 1920, vi + `NEXT_LOCALE=en`, trên bản chép dữ liệu (`PDP_DATA_DIR=<bản chép>`): `thresholds` (3 ô, gợi ý); `title-keywords` (hai dòng, ô Trạng thái); `naming` (3 bộ mẫu: tên chỉ đọc + mẫu lồng; 11 nhãn hiệu; 13 từ viết hoa); `spelling` (174 + 103 từ: lưới 1 / 2 / 3 cột, ô Tìm, Thêm từ ở trên, gõ một ô có giật không); `recipients` (62 người nhận gập: tóm tắt, tìm, mở một dòng); `odoo-columns` (băng cam, 25 dòng bảng, nhãn "Bắt buộc", chọn trường khi xóa bớt dòng, ghi chú gập); `seasons` (30 dịp gập, ngày ba ô, 5 danh sách từ trong dòng, 34 dịp loại); `collection-children` (19 bubble của `pop-up-christmas-cards`, Lên/Xuống); trạng thái nhiều lỗi, khối "Liên quan tới hồ sơ khác", xung đột, khối duyệt (ghi chú tác động ở 3 nhóm), hộp xác nhận, Xong, hộp rời trang. Đã kiểm bằng E2E: axe 0 serious/critical ở `thresholds`, `odoo-columns`, `spelling` và sau đó `seasons`, `collection-children`, `recipients`, `naming` ở 375 px; không cuộn ngang ở 375 px với 5 nhóm; đổi thứ tự (focus ở yên) bằng jsdom và E2E (nhãn hiệu).
- **Ghi nhận / nợ**: (a) **Lỗi có sẵn từ phase 05**: ở danh sách một ô mỗi dòng không `compact` (`name.patterns`, `notes`, giá của nesting) lỗi của một ô hiện **hai lần** (khối lỗi của dòng và lỗi dưới ô cùng địa chỉ `<đường dẫn>[]#<mã dòng>`); mình không đụng (giữ mặc định y như 05), form `compact` không bị; sửa = bỏ `RowIssues` khi ô đã tự hiện lỗi. Mẫu tên trong bộ mẫu chung của phase này dùng đúng component đó nên có cùng tật. (b) `formFieldDescriptors` ghi kiểu `"string,null"` (chuỗi) cho `type: ["string","null"]` ở `children[].label`: có sẵn, không sửa (ngoài phạm vi, form không đọc). (c) `naming` luôn có sẵn một cảnh báo của hồ sơ khác (`NAME_PATTERN_OVERLAP` ở `paperpop-card-pack`), nên sau lần sửa đầu dòng trạng thái ở nhóm này đọc "1 cảnh báo, không chặn lưu" và khối "Liên quan tới hồ sơ khác" hiện cảnh báo đó, dù bạn chưa đụng tới. (d) Hai nơi điều phối (`ProfileEditor`, `SharedUnitEditor`) lặp ~40 dòng và `IssueBlock`: chấp nhận ở F5, tách hook nếu có trang thứ ba. (e) Không đọc được `node_modules/next/dist/docs` (hook chặn).

### Sửa theo review (02/12, chưa commit) — `plans/reports/reviewer-261202-rule-edit-phase-06.md`
Mỗi lỗi có test đỏ trước (chạy trên mã cũ, thấy đỏ), rồi mới sửa. Test mới: `tests/unit/rules-edit-ui/list-editor-focus-and-ids.test.ts` (8) + 1 ở `shared-form-model`, 1 ở `shared-editor-flow`, 1 ở `profile-editor-flow`.
- **W1** Lên/Xuống ở dòng cha có danh sách con: nút điều khiển của dòng có `data-controls={mã dòng}` (`ListRowControls` nhận `rid`); focus tìm `[data-controls="…"] [data-act="…"]`. Test: bấm Xuống ở mục cha đầu của `collection-children` (19 con), focus ở nút Xuống của chính mục cha.
- **W2** Mỗi danh sách có `data-add` riêng (giá trị = id tiêu đề `useId`; ô "Thêm cột" của Odoo bọc trong `<div data-add>`); sau Xóa focus về đúng nút Thêm của danh sách đó. Test: xóa bộ mẫu ở `naming` → "Thêm dòng vào Bộ mẫu". (Test tương tự cho Odoo đã xanh sẵn trên mã cũ, giữ để ghim.)
- **W3** `add()` xóa ô tìm; dòng mới hiện và có focus. Test với 25 từ, tìm "word2", Thêm.
- **W4** `odooColumnsToValue` cắt khoảng trắng đầu/cuối của header (`" default_code "` → `"default_code"`, `"   "` → `""` để server từ chối, `min(1)`).
- **W5 (khoảng trống)** Khối "Liên quan tới hồ sơ khác" có `anchor` (focus được, `tabIndex -1`) khi có lỗi chặn; Xem thay đổi nhảy tới đó, nên câu "Đã chuyển tới…" đúng. Sửa cả `profile-editor.tsx` (1 dòng, cùng chỗ). Test jsdom cho cả hai form + E2E `pattern-set` kiểm `toBeFocused`. **Không đổi khóa nút Xem thay đổi** (dòng 20): người dùng đã quyết (2026-12-02, "theo khuyến nghị"): giữ như phase 05, không khóa; `sku` không thành bắt buộc (S6, ngoài phạm vi).
- **S1** `ListEditor.rowIssues` (mặc định true); `WordListEditor` không compact truyền `false`: lỗi của một ô-một-dòng hiện một lần (sửa lỗi nhân đôi của phase 05; mọi danh sách khác giữ mặc định). Test: câu lỗi xuất hiện đúng 1 lần.
- **S3** Ô tìm và vùng `role=search` có tên theo danh sách (`list.searchLabel`: "Tìm trong danh sách {list}"); dòng "Không có dòng nào khớp." là vùng `status` có sẵn trong trang. **S4** dòng `lines` là `role=group` tên theo `rowName` (trường Odoo; mặc định "Dòng N của {danh sách}", khóa `list.rowOf`). **S5** `ReadOnlyField` dùng `useId` cho id lỗi.
- **Không làm** (theo yêu cầu): tách `IssueBlock` dùng chung (S7), `sku` bắt buộc (S6), `makeRow` tùy chọn (S10), tối ưu hiệu năng (S9, chưa đo).
- **Ghi chú trước** "lỗi nhân đôi của phase 05" ở mục Ghi nhận (a) đã được sửa bằng S1.
- **Cổng sau sửa theo review**: `typecheck`, `lint`, `i18n:scan` sạch; `npm test` 331 file xanh + 3 bỏ qua / 5 060 test xanh + 15 bỏ qua (+11); `npm run build` xanh; E2E rules-shared-edit* + rules-profile-edit + accessibility 44 xanh (2,1 phút); `npm run test:e2e` đủ 84 xanh (3,7 phút). `lib/**` vẫn đúng hai file.
