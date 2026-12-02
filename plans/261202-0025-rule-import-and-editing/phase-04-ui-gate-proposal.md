# Phase 04 — Cổng skill `evon:ui-ux`: đề xuất cho `/rules/import` + khối duyệt dùng chung

Trạng thái: **đề xuất, chưa dựng gì.** Trả lời `ok` (nhận các dòng ✓) hoặc `bỏ 3, 7` (bỏ dòng), `thêm 4x` (thêm một mục chưa chọn sẵn), rồi trả lời mục "Cần bạn quyết" cuối file.
Theo `plans/261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md` §1–§9 và `pdp-audit-web/.claude/skills/ui-ux/SKILL.md` (Mint sương, chỉ chế độ sáng). Đây là màn **mới**, không có bản "trước": chế độ dựng theo gu skill, dòng nào cũng là dựng mới nên không có ảnh trước/sau, chỉ ảnh "sau" ở 375/768/1280/1920 (vi + en).
Đã đọc (chỉ đọc): `phase-04-import-screen-and-shared-review-panel.md`, `plan.md`, `phase-03-impact-preview-dry-run-job.md`, API phase 02 trong `pdp-audit-web-rule-edit-02` (`app/api/rules/{drafts,drafts/[id],drafts/[id]/apply,export,schema}`, `lib/rules/edit/{create-rule-draft,evaluate-rule-draft,draft-api-boundary,rule-change-diff,issue-location,issue-sentence-keys,apply-rule-draft,rule-file-upload,rule-draft-errors}.ts`), trang `/rules`, `components/features/rules-reports/**`, `components/ui/*`, `components/features/{sources,image-check,shared}/**`, `messages/{vi,en}/{rules-edit,rule-issues,rules,guide,guide-screen-rules}.json`, bộ guide + `guide-screens-coverage.test.ts`.

---

## 1. Audit (chạy `audit.sh dialog textarea toast banner`)

> Audit: Next 16 + Tailwind v4 + next-intl, shadcn kiểu tay (`components/ui`), token ở `styles/tokens.css` (bản sao, không sửa). **Phong cách theo dự án: Mint sương** (card trắng bo 20px, không viền, bóng mềm; nút viên thuốc; chỉ sáng). Đã có: `Dialog` + khung `dialog-classes.ts`, `ConfirmDialog`, `Toast`, `Banner`, `Button`, `Input` (+ `controlClasses`), `EmptyState`, `Panel`, `StatTile`, `StatusBadge`, `ScrollFadeRegion`, `LINK_CHIP*`, khung kéo thả của `/sources`, `StepPanel` của `/image-check`, `LeafRows` của `/rules/history` — **dùng lại, không dựng bản thứ hai**. Chưa có: **textarea** (làm nhỏ, mượn `controlClasses`). Thanh cuộn đã có. Không thêm thư viện.

## 2. Quy ước tìm thấy (bám theo, không đổi)

1. **Khung trang**: `PageHeader` (h1 + mô tả ≤160 ký tự, `actions` xếp chồng dưới `sm`, `crumbs` truyền tay vì `PathBreadcrumbs` lấy chữ thô "import") rồi nội dung trong `Panel` (h2). Trang `/rules*` hiện dùng `RulesPageFrame` (4 thẻ); `/rules/import` **không phải thẻ thứ năm** nên tự dựng header: `Dashboard › Quy tắc › Nhập tệp quy tắc`.
2. **Quy trình nhiều bước** đã có ở `/image-check`: `StepPanel` = Panel "Bước n/N · Tên" + viên nhãn trạng thái (icon + chữ, xong = tông đạt có dấu tick, chưa = trung tính), cả danh sách là `<ol>`. Làm y vậy (bản mượn ở `rules-edit/import/import-step-panel.tsx`, comment "gộp vào shared khi trang thứ ba dùng", giống cách `GroupTabsScroller` được mượn).
3. **Tải tệp lên**: khung kéo thả viền đứt 1px nền nhạt + `<input type=file>` thật ẩn (`sr-only`, `tabIndex=-1`) + nút `secondary` mở nó + `<label>` ẩn; lỗi `role="alert"` ngay dưới; giữ tệp đã chọn khi gửi hỏng để thử lại (`odoo-upload-form.tsx`). Skill (`file-upload.md`): câu "Kéo thả…" ẩn trên máy cảm ứng (`[@media(hover:none)]:hidden`), dòng gợi ý nói luật (loại, cỡ) trước khi chọn, đang kéo vào chỉ đổi chữ + đậm nhẹ viền, danh sách lỗi đang hiện thì không bắn toast lỗi.
4. **Màu nghĩa** (DESIGN.md): đỏ chỉ cho Lỗi và nút xóa (hai đỏ không trộn: `--status-fail-*` vs `--danger`), cam chỉ cho "Cần sửa / Kiểm thủ công", xám cho chờ/đang chạy, xanh lá chỉ cho hành động chính và Đạt. Trạng thái luôn icon + chữ. Link/focus trung tính; bấm được trong bảng/danh sách = chip trung tính (`LINK_CHIP*`), mở trang khác = có `ArrowUpRight`.
5. **Tiến độ job**: hỏi mỗi 2 s, dừng ở trạng thái cuối và khi gỡ component, giữ hỏi (và nói rõ) sau lỗi mạng, `AbortController` (`job-progress.tsx`); trạng thái chờ/chạy tông xám.
6. **Hộp thoại**: khung `dialogPanelClasses/PositionClasses/Title/Description/Footer`, `useRestoreFocus`, `keepModalOpenForToasts`, nút xác nhận `loading` (khoá cả đóng khi đang gửi), chân hộp xếp chồng dưới `sm`.
7. **Chữ**: next-intl, tiếng Việt kiểu app (**"Hủy", "Xóa"**, không "Huỷ/Xoá"; spec ghi "Xoá" → đổi cho khớp `common.actions.cancel` và guide). Số qua `formatInteger` + ICU `plural` với `{n, shown}` (như `rules.productTypes.hint`). Tên quy tắc / mục kiểm / giá trị / dòng kỹ thuật là dữ liệu: giữ tiếng Anh, `lang="en"`. Guard: không "Python", "1:1", ".bat", "cửa sổ đen", lệnh, tên file code (`message-catalog-parity.test.ts`); không hex thô (`no-raw-hex.test.ts`).
8. **Nút sao chép** của app tên là **"Sao chép"** (`imageCheck.grade.copy`), không phải "Chép" như spec phase.
9. **Câu lỗi quy tắc** đã có từ phase 01 (`ruleIssues.*`); API trả `sentence: {key, params}` với **khóa đầy đủ** (`ruleIssues.zod.required`) → client dịch bằng `useTranslations()` gốc, `t(key, params)`. Dòng kỹ thuật = `location.technical` (tiếng Anh).
10. **Guide**: trang mới dưới `/rules` mà không có chỗ trong `/guide/rules` làm `guide-screens-coverage.test.ts` đỏ (mục 6 dưới đây).

---

## 3. Bảng đề xuất

`✓` = chọn sẵn. Mọi dòng đều ghi rõ mục **không chọn sẵn** ở mục 3b (gọi bằng `thêm Nx`).

| # | Loại | Chỗ nào | Vấn đề/Mục đích | Cách làm | Nguồn |
|---|---|---|---|---|---|
| 1 ✓ | Cấu trúc | Trang `/rules/import`: bố cục và 4 bước | Luồng một chiều Chọn tệp → Kiểm tra → Lỗi **hoặc** Khác biệt + Tác động → Xác nhận có lý do → Xong. Người dùng phải luôn biết đang ở đâu và chưa có gì bị ghi. | Một cột (cột đọc tối đa 56rem như `/guide`). Header: crumbs `Dashboard › Quy tắc › Nhập tệp quy tắc`, mô tả 1 câu, **không** nút (nút nằm ở các bước). Bốn `StepPanel` trong `<ol>`: **1 Chọn tệp · 2 Kiểm tra tệp · 3 Xem thay đổi · 4 Xác nhận và áp dụng**; "Xong" là trạng thái của bước 4 (khối `Banner` thành công thay thân Panel 4), không phải Panel thứ năm. Bước chưa tới = Panel thu gọn một dòng, viên nhãn "Chưa tới bước này" (thấy cả bản đồ 4 bước, không nhảy). Lỗi → bước 2 mở, 3–4 thu gọn. Hợp lệ → bước 2 thành một dòng "Tệp hợp lệ", bước 3–4 mở. Máy chủ: `page.tsx` chỉ dựng header + `RulesStateBanner` (quy tắc rỗng/hỏng vẫn **phải** nhập được vì nhập là đường cứu) + `<ImportFlow>` client. | `image-check/step-panel.tsx`; `rules-section-tabs.tsx`; phase 04 Req 1, 6 |
| 2 ✓ | Lệch hệ | Bước 1: chọn tệp (kéo thả + nút, lỗi cỡ/kiểu) | Chọn nhầm kiểu/tệp trống/quá cỡ phải nghe ngay, trước khi chờ. Không `ImportFilePicker` thì `/sources` có khung xlsx cứng, không dùng lại được. | Bản `import-file-picker.tsx` theo đúng khuôn `odoo-upload-form.tsx` (khung viền đứt, input thật ẩn, nút `secondary` "Chọn tệp", `<label>` sr-only "Tệp quy tắc .json"). Dòng luật dưới khung: ".json, tối đa 2 MB" + "Chưa có tệp? Tải bộ quy tắc hiện tại về, sửa rồi chọn lại" kèm hai chip **Tải bộ quy tắc hiện tại** (`<a download href=/api/rules/export>`), **Tải lược đồ** (`/api/rules/schema`) và link nhỏ "Xem hướng dẫn" (`/guide/rules#import`). Kiểm ở client (thuần, có unit test): đuôi `.json`, `size 0`, `> 2 MB` → `role="alert"` dưới khung, nút "Kiểm tra tệp" khoá; kéo thả nhiều tệp → lấy tệp đầu + ghi chú. Tên tệp một dòng cắt **giữa**, giữ đuôi `.json`, `title` chỉ khi bị cắt. Tệp đã chọn nằm trong state (không `localStorage`), giữ khi gửi hỏng. Sau khi kiểm xong khung giữ cỡ, nút đổi thành "Chọn tệp khác" (đặt lại luồng + `DELETE` bản nháp). Hằng cỡ 2 MB **sao ở client** (module `lib/rules/edit/rule-file-upload.ts` kéo `node:crypto`, không import vào client); unit test khẳng định bằng hằng của server. | `odoo-upload-form.tsx`; `file-upload.md`; `rule-file-upload.ts` (2 MB, `.json`, UTF-8) |
| 3 ✓ | Cấu trúc | Bước 2 khi lỗi: danh sách lỗi + nút sao chép + tải báo cáo | Vi/lập trình viên cần biết lỗi gì, ở đâu trong tệp, và gửi được cho người sửa tệp. Tất cả hoặc không: một lỗi là cả tệp bị từ chối. | Tóm tắt một câu ("Tệp có N lỗi nên chưa nhập gì. Sửa tệp rồi chọn lại.") + nút **Tải báo cáo lỗi** (`.txt` dựng ở client, `issue-report-download.ts`, `Blob`, không lưu server). `issue-list.tsx`: nhóm theo đơn vị (`<details>`, nhóm đầu mở); mỗi lỗi một `<li>`: icon + nhãn mức (`rules.labels.issueSeverity`) · **câu tiếng Việt** · dòng 2 `unit › path` (mono, `wrap-anywhere`, `lang=en`) + "Trong tệp: `units[17].value…`" khi có `filePointer` · dòng 3 dòng kỹ thuật tiếng Anh muted + nút `secondary sm` **Sao chép** (aria-label nói rõ lỗi nào, chép `technical`; thành công/thất bại bằng toast ngắn như `grade-step`). Link "Mở trong trang Quy tắc" = chip có `ArrowUpRight`, `target=_blank` (mở cùng tab sẽ mất tệp đang kiểm); chỉ hiện khi `unitHref(unit)` có. Hơn 50 lỗi: hiện 50 + "Hiện thêm N lỗi". Cảnh báo (không chặn) gom một `<details>` dưới lỗi, đóng. Khi có lỗi **không** có nút Áp dụng, không có Panel 3–4. Sau khi kiểm xong, **focus nhảy vào tiêu đề kết quả** (`tabIndex=-1`). | `rule-issue-lines.tsx`; `draft-api-boundary.ts` (`sentence`, `location`); phase 04 Req 3 |
| 4 ✓ | Cấu trúc | Bước 3: tóm tắt khác biệt (Thêm/Sửa/Xóa), tệp `full` xóa hồ sơ | Biết trước đúng cái sẽ đổi; **xóa hồ sơ do tệp full là rủi ro lớn nhất** của cả phase và dễ bỏ sót. | Dòng tệp: tên · "Bộ đầy đủ…" / "Một phần…" (`file.scope`); nếu `file.rulesVersion ≠ rulesVersion` thêm dòng muted "Tệp xuất từ quy tắc phiên bản X, app đang ở Y" (người sửa tệp cũ ghi đè phần đã đổi sau đó). `<dl>` ba thẻ nhỏ cạnh nhau ở mọi khổ (`grid-cols-3`, 375 vẫn vừa): **Thêm / Sửa / Xóa** + số đơn vị; ô icon pastel (thêm = tông đạt, sửa = trung tính, **Xóa > 0 = tông `--danger`**, hồng nhạt, icon `Trash2`; Xóa = 0 thì xám nhạt, không nổi). Tệp `full` mà Xóa > 0: thêm `Banner` cảnh báo **"Tệp là bộ đầy đủ: N hồ sơ sẽ bị xóa"** + tên tối đa 5 hồ sơ (+ "xem tất cả" mở danh sách) + lời "Không định xóa thì dừng lại, sửa tệp rồi chọn lại"; nút **Bỏ tệp này** (secondary) luôn ở bước này. Dưới thẻ: danh sách đơn vị theo thứ tự tệp, mỗi đơn vị một `<details>`: tên đơn vị (mono) + chip loại (Hồ sơ sản phẩm/Cấu hình chung) + chip Thêm/Sửa/Xóa (icon + chữ) + "N chỗ đổi". Mở ra: bảng lá **Đường dẫn · Cũ · Mới** theo mẫu `LeafRows` của lịch sử (khối `pre` mono `max-h-40` cuộn, chỉ nhận Tab khi tràn; ô trống = "(chưa có)"; lá đường dẫn rỗng = "cả đơn vị"); dưới `sm` xếp "Cũ" trên "Mới". Dùng lại khóa `rules.history.leafColumns/noValue/oldValueLabel`, `rules.recent.wholeUnit`. Hơn 20 đơn vị / 50 lá: "Hiện thêm". Màu không là tín hiệu duy nhất. | `rule-change-diff.ts` (`UnitDiff`); `rule-history-table.tsx`; `stat-tile.tsx`; DESIGN.md (đỏ = lỗi/xóa) |
| 5 ✓ | Cấu trúc | Bước 3: khối Ảnh hưởng tới sản phẩm (hỏi trạng thái, done/stale/failed) | Phase 03 chạy ngầm; người dùng phải thấy nó đang chờ/đang tính/xong/hỏng mà không phải tải lại, và không bấm Áp dụng trên số liệu cũ. | `impact-panel.tsx` (trình bày thuần, nhận `impact` + `onRecheck`) + hook `use-impact-poll.ts` (2 s, `AbortController`, dừng ở `done|stale|failed` và khi gỡ). Mọi trạng thái là một dòng chữ **cố định chiều cao tối thiểu** trong `role="status"` `aria-live="polite"`, **chỉ đổi chữ khi trạng thái đổi** (không đọc mỗi lần hỏi): `queued` "Đang chờ tới lượt tính…" · `running` spinner + "Đang thử bộ quy tắc mới trên các sản phẩm đã kiểm…" (không thanh tiến độ vì GET chưa trả tiến độ; nếu 03 trả `{current,total}` thì dùng `ProgressBar`) · lỗi mạng "Không kết nối được, đang thử lại…". `done`: câu tổng ("N trên M sản phẩm đổi kết quả" / "Không sản phẩm nào đổi kết quả") + dòng Done nếu `doneAffected>0` + bảng **Mục kiểm · Từ · Sang · Số sản phẩm** (tối đa 20 dòng, trong `ScrollFadeRegion`; "Từ/Sang" là `StatusBadge`; sắp **Đạt→Lỗi** trước, rồi Lỗi→Đạt, rồi →Kiểm thủ công/→Thiếu tham chiếu, còn lại theo số) và dưới mỗi dòng 5 ví dụ đầu (chip tên sản phẩm `LINK_CHIP_NAME` + `ArrowUpRight`, mở `/products/<handle>` tab mới, nhãn "Done, không tự đổi" nếu `done`) + "Hiện thêm". `stale`: `Banner` xám "Quy tắc vừa đổi ở nơi khác" + nút **Kiểm lại tệp**; khối Khác biệt giữ nhưng nút Áp dụng khoá. `failed`: `Banner` lỗi "Không tính được ảnh hưởng… Bạn vẫn áp dụng được" + **Kiểm lại tệp**. "Kiểm lại tệp" = gửi lại **cùng đối tượng `File` đang giữ trong state** (không có API tính lại; bản nháp cũ bị `DELETE`). | `phase-03` (summary, 5 trạng thái); `job-progress.tsx`; `status-badge.tsx` |
| 6 ✓ | Cấu trúc | Hộp xác nhận (lý do bắt buộc, xung đột phiên bản) | Mọi thay đổi ghi vào Lịch sử kèm lý do; ghi nhầm khó gỡ. `ConfirmDialog` chung chỉ có mô tả + hai nút, không có ô nhập, không có trạng thái xung đột. | `confirm-change-dialog.tsx` dùng đúng khung hộp đã duyệt (`dialog-classes.ts`, `useRestoreFocus`, `keepModalOpenForToasts`). Tiêu đề "Áp dụng thay đổi này?"; một dòng tóm tắt "N đơn vị đổi: a thêm, b sửa, c xóa"; nếu ảnh hưởng `failed`: dòng "Chưa tính được ảnh hưởng tới sản phẩm"; ô **Lý do thay đổi** (`reason-field.tsx`: `<textarea>` dùng `controlClasses` + `min-h-24`, 16px dưới md, nhãn thật, gợi ý "Ghi vào Lịch sử… tối đa 500 ký tự", bộ đếm `n/500` `aria-live=off`) — **rỗng khi bấm Áp dụng → `aria-invalid` + câu "Cần ghi lý do để áp dụng." + focus về ô** (nút không khóa sẵn: nút khóa mà không giải thích). Nút "Hủy" + **"Áp dụng"** (tệp full xóa hồ sơ: nút `destructive` **"Áp dụng và xóa N hồ sơ"**). Đang gửi: nút `loading`, hộp không đóng được. Lỗi trả về, **không toast, nói ngay trong hộp**: `RULES_VERSION_CONFLICT` → hộp đổi sang trạng thái xung đột (icon + "Quy tắc vừa đổi" + câu + nút **Kiểm lại tệp**, giữ lý do đã gõ trong state, đóng được); `DRAFT_BLOCKED` → đóng hộp, quay bước 2 với `blocking` mới; `DRAFT_NOT_OPEN`/`NOTHING_TO_APPLY`/`BACKUP_FAILED` → câu riêng, hộp mở, thử lại được; lỗi khác → `useErrorText`. Esc đóng (trừ khi đang gửi); mở thì focus vào ô lý do. | `apply/route.ts` (409 `code`, 400, 500); `apply-rule-draft.ts` (thứ tự); `confirm-dialog.tsx` |
| 7 ✓ | Cấu trúc | Trạng thái Xong (đường tới Lịch sử, gợi ý hoàn tác) | Cho thấy đã ghi thật, ghi ở đâu, và không hứa nút chưa có. | Thân bước 4 thành `Banner` `success`: **"Đã nhập xong"** + "Lần thay đổi #N: X đơn vị đổi." + "App đã sao lưu dữ liệu trước khi nhập." + hai nút: chip/nút `secondary` **"Xem trong Lịch sử"** → `/rules/history?set=N` (cùng `historyFilterHref`) và **"Nhập tệp khác"** (đặt lại). Bước 1–3 thu thành một dòng tóm tắt (tên tệp · đã nhập). Focus nhảy vào khối Xong (`tabIndex=-1`); không toast (khối đang hiện, `role=status` đã báo). **Không có nút Hoàn tác và không có câu hứa hoàn tác ở phase này** (hoàn tác ở màn Lịch sử là phase 08); phase 08 thêm câu + nút cùng commit. | `apply/route.ts` (`{changeSetId, backup}`); `rule-links.ts` `historyFilterHref`; `phase-08` |
| 8 ✓ | Cấu trúc | Đầu trang `/rules`: nút vào màn nhập | Đường vào hiện chưa có; spec đòi bốn nút ở header, quá nặng ở 375 (xếp chồng 4 nút, nhiều nút nhấn ngang nhau). | Header `/rules` có **hai** nút: **"Nhập tệp quy tắc"** (chính, icon `FileUp`, `Link` → `/rules/import`) và **"Tải bộ quy tắc hiện tại"** (`secondary`, icon `Download`, `<a download>`). "Tải lược đồ" và "Hướng dẫn viết tệp" (phase 09, thêm vào lúc đó, không dựng nút ẩn) nằm trong khối trợ giúp bước 1 (hàng 2). Nút chỉ ở thẻ **Hồ sơ sản phẩm** (không ở Catalog/Shared/History: tránh bốn nơi cùng việc). Cần thêm prop tùy chọn `actions` cho `RulesPageFrame` (xem mục 8, điểm lệch 6). Đổi `rules.description` (đang viết "chỉ xem": sai khi có nút nhập) cho cả 4 thẻ. | `rules/page.tsx`; `page-header.tsx` (`actions`); phase 04 Req 1 |
| 9 ✓ | Hỏng | Trạng thái rỗng / tải / lỗi (cả trang) | Màn trắng hay "Đã có lỗi" không nói bước tiếp (§9, "Hỏng" của skill). | **Đầu**: khung kéo thả *là* nội dung (không `EmptyState` thừa). **Đang kiểm tra**: nút `loading` + `role=status` "Đang kiểm tra tệp…" + `Skeleton` chỗ Panel 2. **Tệp trùng quy tắc đang dùng** (`nothingChanged`): bước 2 xanh nhạt "Không có gì để đổi" + câu + "Chọn tệp khác". **Lỗi gửi tệp** (inline `role=alert` dưới khung, giữ tệp): 413 quá cỡ, 415 sai kiểu, 400 trống/không UTF-8/không đọc được tệp, 411 → câu chung, mạng → `errors.client.network`, 500 `RULES_UNREADABLE` → câu "App không đọc được bộ quy tắc đang lưu… báo lập trình viên". **Rỗng/hỏng quy tắc** (`RulesStateBanner`, vẫn nhập được). **Không tải được trang** → `LoadProblem` trên cùng, luồng vẫn hiện. **Bỏ trang giữa chừng**: bản nháp mở được dọn ở máy chủ (giữ 20), không hỏi "rời trang?". Chữ rỗng/mô tả theo §9: câu nói vì sao + việc kế. | `load-problem.tsx`; `rules-state-banner.tsx`; `rule-draft-errors.ts`; §9 |
| 10 ✓ | Hỏng | Bàn phím, `aria-live`, màn 375 | Bốn thứ dễ hỏng: đi bằng Tab, đọc bằng trình đọc màn hình, đủ chỗ ở 375, chạm ≥ 44px. | **Bàn phím**: mọi thứ là `button/a/summary/textarea` thật; khung kéo thả không là tab stop (nút kế bên mở hộp chọn); thứ tự Tab = thứ tự đọc; sau Kiểm tra focus vào h2 kết quả; sau Áp dụng focus vào khối Xong; đóng hộp trả focus về nút Áp dụng. **aria-live**: một vùng `role=status` cho chữ chuyển bước ("Đang kiểm tra", "Tệp có N lỗi", "Đã kiểm tra: N đơn vị đổi") và một vùng riêng cho tác động (chỉ đổi khi đổi trạng thái); danh sách lỗi là `<ul>`, tên lỗi có aria-label đủ nghĩa. **375**: không cuộn ngang trang (`min-w-0`, `wrap-anywhere` cho đường dẫn/khóa); bảng tác động trong `ScrollFadeRegion` có tên; ba thẻ khác biệt vẫn 3 cột; nút ≥ 44px (Button mặc định), chân hộp xếp chồng; viên nhãn bước xuống dòng nguyên khối dưới tiêu đề (hành vi `Panel.hint`). Câu "Kéo thả…" ẩn trên cảm ứng. `prefers-reduced-motion`: spinner dừng, không hiệu ứng khác. Tương phản theo token (không hex thô). | `docs/design-system.md` (cỡ chạm, toast/dialog), `responsive.md`, axe 0 serious/critical |

### 3b. Mục KHÔNG chọn sẵn (thêm bằng `thêm Nx`)

| # | Thuộc dòng | Mục | Vì sao không chọn sẵn |
|---|---|---|---|
| 1x | 1 | Bố cục hai cột từ `xl` (khác biệt trái, tác động phải) | Bảng lá rộng; một cột đọc từ trên xuống đúng thứ tự "xem rồi mới áp dụng". Hai cột thêm một nhịp cuộn mà không có lợi cho màn ít khi dùng. |
| 1y | 1 | Ẩn hẳn bước chưa tới (thay vì Panel thu gọn một dòng) | Gọn hơn nhưng mất bản đồ 4 bước và làm trang nhảy khi sang bước sau. Người dùng quyết kiểu. |
| 2x | 2 | **Tự kiểm tra ngay khi chọn/thả tệp** (không có nút "Kiểm tra tệp") | Tiết kiệm một lần bấm nhưng mỗi lần thả nhầm tệp là một bản nháp lưu ở máy chủ; nút làm cho "gửi lên" là hành động có chủ ý (như `/sources`). |
| 2y | 2 | Hỏi xác nhận khi rời trang lúc đang xem bản nháp (`beforeunload`) | Không mất dữ liệu quy tắc (chưa ghi); chỉ tốn lời cảnh báo. |
| 3x | 3 | Hiển thị đoạn JSON quanh chỗ lỗi trong tệp | Cần đọc lại nội dung tệp ở client; phase 04 ghi "client không đọc nội dung tệp để quyết định". `filePointer` đủ để tìm trong trình soạn văn bản. |
| 3y | 3 | Thanh lọc lỗi (theo mã / theo đơn vị) | Một tệp thật thường vài chục lỗi cùng một nguyên nhân; nhóm theo đơn vị + báo cáo `.txt` đủ. |
| 4x | 4 | Gõ lại từ khóa (vd "XÓA") mới áp dụng được khi tệp full xóa hồ sơ | Đã có: cảnh báo + tên hồ sơ + nút đỏ có số + sao lưu trước khi ghi + hoàn tác (phase 08). Vi là một người dùng, cân nhắc ở Q5. |
| 4y | 4 | Bộ lọc "chỉ hiện Xóa" trong danh sách đơn vị | Thêm control cho việc `Banner` đã nêu; làm khi tệp thật quá dài. |
| 5x | 5 | Xuất danh sách sản phẩm đổi (`.csv`) | Không có trong phase 03; thêm API. |
| 5y | 5 | Mở sẵn ví dụ của mọi dòng chuyển trạng thái | Bảng dài hàng trăm sản phẩm; mở dần (5 ví dụ đầu) giữ trang ngắn. |
| 6x | 6 | Câu lý do soạn sẵn / điền sẵn tên tệp | Điền sẵn làm "bắt buộc ghi lý do" thành thủ tục; app không nên tự bịa chữ cho người dùng. |
| 6y | 6 | Ctrl/⌘+Enter để áp dụng | Tiện nhưng là phím tắt chưa có ở chỗ nào khác của app. |
| 7x | 7 | Nút Hoàn tác ngay ở trạng thái Xong | Có API (phase 02) nhưng luồng hoàn tác (xem khác biệt/tác động, lý do) là phase 08; làm ở đây sẽ có hai lối vào cùng việc. Xem Q2. |
| 8x | 8 | Nút nhập ở cả 4 thẻ của `/rules` | Bốn nơi cùng một việc; thẻ Hồ sơ là chỗ người ta đến để đổi quy tắc. |
| 9x | 9 | Nhớ tệp/bản nháp giữa các lần mở trang | Trái với Security phase 04 (không giữ tệp ở `localStorage`); bản nháp mở được gỡ ở máy chủ. |
| 10x | 10 | Chế độ "Xem thay đổi" cho trình đọc màn hình dạng bảng thay vì `<details>` | `<details>` + bảng có `th scope` đủ; tách riêng chỉ làm hai bản. |

---

## 4. Chữ hiển thị mới (namespace `rulesEdit`, file `messages/{vi,en}/rules-edit.json`, hiện `{}`)

> Chú ý tên file thật là `rules-edit.json` (`rulesEdit` ở `messages/vi/index.ts`), phase ghi `rulesEdit.json`. Mọi số là chuỗi đã qua `formatInteger` (tham số `shown`) cùng `n` cho số nhiều, giống `rules.productTypes.hint`. `vi` chỉ có nhánh `other`. Chữ dữ liệu (tên quy tắc/khóa/đường dẫn/dòng kỹ thuật) không dịch.

**Vào trang & khung**

| Khóa | vi | en |
|---|---|---|
| `entry.import` | Nhập tệp quy tắc | Import rules file |
| `entry.export` | Tải bộ quy tắc hiện tại | Download current rules |
| `entry.schema` | Tải lược đồ | Download schema |
| `entry.guide` | Xem hướng dẫn | Read the guide |
| `page.description` | Đổi nhiều quy tắc một lần bằng tệp. App kiểm cả tệp, cho xem thay đổi và ảnh hưởng, chỉ áp dụng khi bạn xác nhận. | Change many rules at once with a file. The app checks the whole file, shows what changes and what it affects, and applies it only when you confirm. |
| `step.title` | Bước {step}/4 · {title} | Step {step}/4 · {title} |
| `step.choose` / `step.check` / `step.review` / `step.apply` | Chọn tệp / Kiểm tra tệp / Xem thay đổi / Xác nhận và áp dụng | Choose the file / Check the file / Review the changes / Confirm and apply |
| `state.waiting` | Chưa tới bước này | Not reached yet |
| `state.noFile` / `state.fileChosen` | Chưa chọn tệp / Đã chọn tệp | No file yet / File chosen |
| `state.notChecked` / `state.checking` | Chưa kiểm tra / Đang kiểm tra | Not checked yet / Checking |
| `state.errors` | `{n, plural, other {{shown} lỗi}}` | `{n, plural, one {{shown} error} other {{shown} errors}}` |
| `state.valid` / `state.nothing` | Tệp hợp lệ / Không có gì để đổi | File is valid / Nothing to change |
| `state.units` | `{n, plural, other {{shown} đơn vị đổi}}` | `{n, plural, one {{shown} unit changes} other {{shown} units change}}` |
| `state.waitingYou` / `state.imported` | Chờ bạn xác nhận / Đã nhập | Waiting for you / Imported |

**Chọn tệp**

| Khóa | vi | en |
|---|---|---|
| `picker.drop` | Kéo thả tệp quy tắc vào đây | Drop the rules file here |
| `picker.dropping` | Thả tệp để chọn | Drop the file to choose it |
| `picker.rule` | Tệp .json, tối đa {mb} MB | A .json file, up to {mb} MB |
| `picker.help` | Chưa có tệp? Tải bộ quy tắc hiện tại về, sửa rồi chọn lại. | No file yet? Download the current rules, edit them, then choose the file. |
| `picker.choose` / `picker.chooseOther` | Chọn tệp / Chọn tệp khác | Choose file / Choose another file |
| `picker.fileLabel` | Tệp quy tắc .json | Rules file (.json) |
| `picker.chosen` | Đã chọn: {name} `<num>({kb} KB)</num>` | Chosen: {name} `<num>({kb} KB)</num>` |
| `picker.submit` / `picker.checking` | Kiểm tra tệp / Đang kiểm tra tệp… | Check file / Checking the file… |
| `picker.problem.notJson` | Chỉ nhận tệp .json. | Only .json files are accepted. |
| `picker.problem.empty` | Tệp trống. | The file is empty. |
| `picker.problem.tooLarge` | Tệp lớn hơn {mb} MB nên không nhận. | The file is larger than {mb} MB, so it is not accepted. |
| `picker.problem.many` | Chỉ chọn một tệp. App lấy tệp đầu tiên. | Choose one file only. The app took the first one. |
| `picker.problem.notUtf8` | Tệp không phải văn bản UTF-8. Lưu lại ở dạng UTF-8 rồi chọn lại. | The file is not UTF-8 text. Save it as UTF-8 and choose it again. |
| `picker.problem.unreadable` | Không đọc được tệp gửi lên. Chọn lại tệp. | The uploaded file could not be read. Choose it again. |
| `picker.problem.rulesUnreadable` | App không đọc được bộ quy tắc đang lưu nên chưa kiểm được tệp. Báo lập trình viên. | The app cannot read the stored rules, so it could not check the file. Tell the developer. |

**Kiểm tra, lỗi, báo cáo**

| Khóa | vi | en |
|---|---|---|
| `file.scope.full` | Bộ đầy đủ: hồ sơ không có trong tệp sẽ bị xóa | Full set: product types missing from the file will be deleted |
| `file.scope.partial` | Một phần: chỉ các mục trong tệp thay đổi | Partial: only the units in the file change |
| `file.versions` | Tệp xuất từ quy tắc phiên bản {file}, app đang ở phiên bản {now}. | The file was exported from rules version {file}; the app is at version {now}. |
| `check.errors` | `{n, plural, other {Tệp có {shown} lỗi nên chưa nhập gì. Sửa tệp rồi chọn lại.}}` | `{n, plural, one {The file has {shown} error, so nothing was imported. Fix the file and choose it again.} other {The file has {shown} errors, so nothing was imported. Fix the file and choose it again.}}` |
| `check.rulesMoved` | Quy tắc vừa đổi nên tệp này có lỗi mới. | The rules just changed, so this file now has new errors. |
| `check.nothing` | Tệp giống hệt quy tắc đang dùng nên không có gì để nhập. | The file is identical to the rules in use, so there is nothing to import. |
| `issue.group` | `{unit} <num>({shown})</num>` | same |
| `issue.inFile` | Trong tệp: {pointer} | In the file: {pointer} |
| `issue.copy` / `issue.copied` / `issue.copyFailed` | Sao chép / Đã sao chép / Không sao chép được | Copy / Copied / Could not copy |
| `issue.copyLabel` | Sao chép dòng kỹ thuật của lỗi tại {where} | Copy the technical line of the error at {where} |
| `issue.open` | Mở trong trang Quy tắc | Open on the Rules page |
| `issue.more` | `{n, plural, other {Hiện thêm {shown} lỗi}}` | `{n, plural, one {Show {shown} more error} other {Show {shown} more errors}}` |
| `issue.warnings` | `{n, plural, other {Cảnh báo ({shown}), không chặn nhập}}` | `{n, plural, one {Warning ({shown}), it does not block the import} other {Warnings ({shown}), they do not block the import}}` |
| `report.download` | Tải báo cáo lỗi | Download error report |
| `report.fileName` | bao-cao-loi-{name}.txt | error-report-{name}.txt |
| `report.title` / `report.file` / `report.sha` / `report.at` | Báo cáo lỗi nhập tệp quy tắc / Tệp: {name} / sha256: {sha} / Kiểm lúc: {time} | Rules import error report / File: {name} / sha256: {sha} / Checked at: {time} |
| `report.totals` | `{errors} lỗi, {warnings} cảnh báo` | `{errors, plural, one {# error} other {# errors}}, {warnings, plural, one {# warning} other {# warnings}}` |
| `report.where` / `report.technical` | Chỗ lỗi: {where} / Dòng kỹ thuật: {line} | Where: {where} / Technical line: {line} |

**Xem thay đổi, tác động**

| Khóa | vi | en |
|---|---|---|
| `diff.heading` | Thay đổi | Changes |
| `diff.added` / `diff.changed` / `diff.removed` | Thêm / Sửa / Xóa | Added / Changed / Removed |
| `diff.units` | `{n, plural, other {{shown} đơn vị}}` | `{n, plural, one {{shown} unit} other {{shown} units}}` |
| `diff.kind.productType` / `diff.kind.shared` | Hồ sơ sản phẩm / Cấu hình chung | Product type / Shared setting |
| `diff.leaves` | `{n, plural, other {{shown} chỗ đổi}}` | `{n, plural, one {{shown} change} other {{shown} changes}}` |
| `diff.moreUnits` / `diff.moreLeaves` | `{n, plural, other {Hiện thêm {shown} đơn vị}}` / `…chỗ đổi` | `{n, plural, one {Show {shown} more unit} other {Show {shown} more units}}` / `…change(s)` |
| `diff.fullRemoves.title` | `{n, plural, other {Tệp là bộ đầy đủ: {shown} hồ sơ sẽ bị xóa}}` | `{n, plural, one {The file is a full set: {shown} product type will be deleted} other {The file is a full set: {shown} product types will be deleted}}` |
| `diff.fullRemoves.body` | Hồ sơ không có trong tệp bị xóa khỏi quy tắc: {names}. Không định xóa thì dừng lại, sửa tệp rồi chọn lại. | Product types missing from the file are deleted from the rules: {names}. If you do not mean to delete them, stop here, fix the file and choose it again. |
| `diff.discard` | Bỏ tệp này | Discard this file |
| `impact.heading` | Ảnh hưởng tới sản phẩm | Effect on products |
| `impact.queued` | Đang chờ tới lượt tính… | Waiting for its turn… |
| `impact.running` | Đang thử bộ quy tắc mới trên các sản phẩm đã kiểm. Có thể mất một lúc. | Trying the new rules on the checked products. This can take a while. |
| `impact.retrying` | Không kết nối được, đang thử lại… | Could not connect, trying again… |
| `impact.none` | `{n, plural, other {Không sản phẩm nào đổi kết quả (đã thử trên {shown} sản phẩm).}}` | `{n, plural, one {No product changes result (tried on {shown} product).} other {No product changes result (tried on {shown} products).}}` |
| `impact.some` | `{changed, plural, other {{changedShown} trên {totalShown} sản phẩm đổi kết quả.}}` | `{changed, plural, one {{changedShown} of {totalShown} products changes result.} other {{changedShown} of {totalShown} products change result.}}` |
| `impact.doneAffected` | `{n, plural, other {{shown} sản phẩm đã ký Done và sẽ không tự đổi.}}` | `{n, plural, one {{shown} product is already signed off as Done and will not change by itself.} other {{shown} products are already signed off as Done and will not change by themselves.}}` |
| `impact.columns.item` / `.from` / `.to` / `.products` | Mục kiểm / Từ / Sang / Số sản phẩm | Check / From / To / Products |
| `impact.examples` / `impact.doneTag` | Ví dụ / Done, không tự đổi | Examples / Done, will not change by itself |
| `impact.moreExamples` | `{n, plural, other {Hiện thêm {shown} sản phẩm}}` | `{n, plural, one {Show {shown} more product} other {Show {shown} more products}}` |
| `impact.stale.title` / `impact.stale.body` | Quy tắc vừa đổi ở nơi khác / Kết quả này tính trên bộ quy tắc cũ nên không dùng để áp dụng được nữa. | The rules just changed elsewhere / This result was worked out on the old rules, so it can no longer be applied. |
| `impact.failed.title` / `impact.failed.body` | Không tính được ảnh hưởng / Bạn vẫn áp dụng được, nhưng chưa biết thay đổi này làm đổi bao nhiêu sản phẩm. | Could not work out the effect / You can still apply it, but you will not know how many products it changes. |
| `impact.recheck` | Kiểm lại tệp | Check the file again |

**Xác nhận, xong**

| Khóa | vi | en |
|---|---|---|
| `apply.intro` | Khi áp dụng, app sao lưu dữ liệu trước, rồi ghi một lần thay đổi vào Lịch sử kèm lý do bạn nhập. | When you apply, the app backs up the data first, then records one change in the History with the reason you give. |
| `apply.open` / `apply.waitImpact` | Áp dụng thay đổi… / Chờ tính xong ảnh hưởng rồi áp dụng. | Apply changes… / Apply once the effect has been worked out. |
| `confirm.title` | Áp dụng thay đổi này? | Apply these changes? |
| `confirm.summary` | `{n, plural, other {{shown} đơn vị đổi: {added} thêm, {changed} sửa, {removed} xóa.}}` | `{n, plural, one {{shown} unit changes: {added} added, {changed} changed, {removed} removed.} other {{shown} units change: {added} added, {changed} changed, {removed} removed.}}` |
| `confirm.impactUnknown` | Chưa tính được ảnh hưởng tới sản phẩm. | The effect on products has not been worked out. |
| `confirm.reason` | Lý do thay đổi | Reason for the change |
| `confirm.reasonHint` | Ghi vào Lịch sử cùng tên tệp. Tối đa {max} ký tự. | Recorded in the History with the file name. Up to {max} characters. |
| `confirm.reasonRequired` | Cần ghi lý do để áp dụng. | A reason is needed to apply. |
| `confirm.apply` | Áp dụng | Apply |
| `confirm.applyRemoving` | `{n, plural, other {Áp dụng và xóa {shown} hồ sơ}}` | `{n, plural, one {Apply and delete {shown} product type} other {Apply and delete {shown} product types}}` |
| `confirm.conflict.title` / `.body` | Quy tắc vừa đổi / Có người sửa quy tắc sau lúc bạn kiểm tệp, nên thay đổi này không còn đúng. Kiểm lại tệp để xem thay đổi trên bộ quy tắc mới. | The rules just changed / Someone changed the rules after you checked the file, so this change is no longer right. Check the file again to see the change on the new rules. |
| `confirm.error.notOpen` | Thay đổi này đã được áp dụng hoặc đã hủy. Chọn lại tệp nếu cần. | This change was already applied or discarded. Choose the file again if you need to. |
| `confirm.error.nothing` | Tệp không còn khác gì quy tắc đang dùng, nên không có gì để áp dụng. | The file no longer differs from the rules in use, so there is nothing to apply. |
| `confirm.error.backup` | Không sao lưu được dữ liệu nên chưa đổi gì. Thử lại; vẫn lỗi thì báo lập trình viên. | The data could not be backed up, so nothing was changed. Try again; if it still fails, tell the developer. |
| `done.title` | Đã nhập xong | Imported |
| `done.detail` | `Lần thay đổi #{id}: {n, plural, other {{shown} đơn vị đổi}}.` | `Change #{id}: {n, plural, one {{shown} unit changed} other {{shown} units changed}}.` |
| `done.backup` | App đã sao lưu dữ liệu trước khi nhập. | The app backed up the data before importing. |
| `done.history` / `done.another` | Xem trong Lịch sử / Nhập tệp khác | See it in the History / Import another file |

**Đổi chữ đã có (cùng commit chữ, §9)**

| Khóa | vi (mới) | en (mới) |
|---|---|---|
| `rules.description` | Quy tắc kiểm tra đang dùng. Muốn đổi nhiều quy tắc một lần thì nhập tệp. Văn bản quy tắc giữ tiếng Anh. | The check rules in use. To change many rules at once, import a file. Rule names and values are in English; their explanations are written in Vietnamese. |
| `guide.screens.rules` | `<b>Quy tắc</b>: xem 4 thẻ <b>Hồ sơ sản phẩm</b>, <b>Danh mục quy tắc</b>, <b>Cấu hình chung</b>, <b>Lịch sử</b>; nút <b>Nhập tệp quy tắc</b> đổi nhiều quy tắc một lần.` | `<b>Rules</b>: browse the 4 tabs …; the <b>Import rules file</b> button changes many rules at once.` |

> Chữ "Nhập tệp quy tắc" ở `entry.import` phải đúng từng ký tự với `<b>…</b>` trong guide (`guide-bold-names-match-ui.test.ts`).

## 5. File tạo / sửa (mỗi file < 200 dòng; sở hữu của phase)

**Tạo** (spec đã có; thêm/đổi so với phase ghi chú bằng `+`):
- `app/(pages)/rules/import/page.tsx` — server: `generateMetadata` (`rulesEdit.entry.import`), header + `RulesStateBanner` + `<ImportFlow>`.
- `components/features/rules-edit/import/`: `import-flow.tsx` (nhà của máy trạng thái, nối API), `import-flow-state.ts` (reducer `idle→picked→checking→invalid|nothing|review→applying→done`, + `stale`/`conflict`), `import-step-panel.tsx` (+, bản mượn của `StepPanel`), `import-file-picker.tsx`, `import-file-problem.ts` (+, kiểm client + `MAX_IMPORT_FILE_MB`), `import-result.tsx`.
- `components/features/rules-edit/review/`: `issue-list.tsx`, `issue-row.tsx` (+, nút sao chép, vị trí), `issue-report-download.ts`, `diff-summary.tsx`, `unit-diff-detail.tsx`, `diff-value-cell.tsx` (+, `JSON.stringify` + `pre` cuộn, giống `JsonCell`), `impact-panel.tsx`, `impact-view-model.ts` (+, sắp xếp chuyển trạng thái, giới hạn ví dụ — thuần, có test), `use-impact-poll.ts` (+), `confirm-change-dialog.tsx`, `reason-field.tsx` (+, textarea cục bộ, không thêm vào `components/ui`), `apply-error-text.ts` (+, mã/ trạng thái → khóa chữ), `draft-api-client.ts` (zod parse `{draftId,…}`, GET draft, apply, DELETE; hằng đường dẫn **ở đây**, không thêm vào `shared/api-client.ts`).
- `messages/{vi,en}/rules-edit.json` (điền), `tests/unit/rules-edit-ui/{import-flow-state,import-file-problem,issue-report-download,impact-view-model}.test.ts`, `tests/unit/ui/confirm-change-dialog.test.ts` (+), `tests/e2e/rules-import.spec.ts`, `tests/e2e/support/rules-import-files.ts` (+, dựng 3 tệp thử).
- Guide: `components/features/guide/screens/rules-import-guide-screen.ts` (+, `RULES_IMPORT_GUIDE_PART`).

**Sửa**: `app/(pages)/rules/page.tsx` (chỉ truyền `actions`), `components/features/rules-reports/rules-section-tabs.tsx` (+ prop `actions` tùy chọn, 3 dòng — xem điểm lệch 6), `components/features/guide/screens/rules-guide-screen.ts` (+ part, + dòng `purpose.import`), `components/features/guide/guide-screen-pages.ts` (`routes` + `'/rules/import'`, `columnSources` + `'rulesEdit.impact'`), `components/features/guide/guide-screen-spec-types.ts` (`AppRoute` + `'/rules/import'`), `messages/{vi,en}/{rules,guide,guide-screen-rules}.json`, `tests/e2e/accessibility.spec.ts` (+1 URL `/rules/import`, tuần tự).
**Không đụng**: `lib/**`, `app/api/**`, `worker/**`, `components/{ui,shell,data-table,status,jobs,media}/**`, `components/features/shared/**`, phần còn lại của `rules-reports/**`.

## 6. Hướng dẫn `/guide/rules` cho màn nhập (bắt buộc cùng commit chữ)

`guide-screens-coverage.test.ts` đỏ nếu thiếu: (a) mọi route `app/(pages)` phải nằm trong `routes` của một trang guide, (b) mọi hàng có chữ vi + en, (c) mọi `<b>` khớp tên trên màn, (d) mọi khóa `…columns…` dưới `columnSources` có hàng.

1. `GUIDE_SCREEN_PAGES.rules.routes` thêm `'/rules/import'`; `columnSources` thêm `'rulesEdit.impact'` (có `impact.columns.*`).
2. `AppRoute` thêm `'/rules/import'` (để `to: '/rules/import'` biên dịch).
3. `RULES_IMPORT_GUIDE_PART` (id `import`, `messageKey: 'import'`, label `{ key: 'rulesEdit.entry.import' }`), đặt **sau** part Lịch sử: `blocks` `imFlow, imPicker, imErrors, imDiff, imImpact, imConfirm` (label = tên bước trên màn) · `columns` bảng `impactTable` (4 hàng `colItem, colFrom, colTo, colProducts`, label = `rulesEdit.impact.columns.*`) · `controls` `ctlDiscard` (label `rulesEdit.diff.discard`) · `numbers` `numUnits, numImpact` · `states` `imNothing, imStale, imFailed, imDone`.
4. `purpose` của `RULES_GUIDE_SCREEN` thêm hàng `{ id: 'import', to: '#import' }`; **sửa hai câu hiện sai** khi có nút nhập: `purpose.what` ("Trang chỉ để xem, không có nút sửa") và `guide.json › screens.rules` ("chỉ xem"). `purpose.tabs` giữ nguyên (nhập không phải thẻ).

Chữ (vi / en), dưới `import.*` trong `guide-screen-rules.json`, ngưỡng "2 MB", "500 ký tự" soát tay theo hằng trong code:

| Khóa | vi | en |
|---|---|---|
| `purpose.import` | Muốn đổi nhiều quy tắc một lần: bấm <b>Nhập tệp quy tắc</b> ở đầu thẻ Hồ sơ sản phẩm; cách làm ở phần <b>Nhập tệp quy tắc</b> bên dưới. | To change many rules at once, press <b>Import rules file</b> at the top of the Product types tab; how it works is in the <b>Import rules file</b> part below. |
| `purpose.what` (cuối câu) | Bốn thẻ chỉ để xem; đổi nhiều quy tắc một lần thì nhập tệp. Thấy một quy tắc sai mà không biết sửa thế nào thì báo lập trình viên. | The four tabs are for reading; to change many rules at once, import a file. If a rule looks wrong and you do not know how to fix it, tell the developer. |
| `import.blocks.imFlow` | Nhập tệp đi bốn bước: chọn tệp, kiểm tra, xem thay đổi, xác nhận. Quy tắc chỉ đổi ở bước cuối; đóng trang trước đó thì không có gì thay đổi. | Importing takes four steps: choose the file, check it, review the changes, confirm. The rules change only at the last step; if you close the page before that, nothing changes. |
| `import.blocks.imPicker` | Kéo thả hoặc bấm nút để chọn một tệp .json, tối đa 2 MB. Tệp đúng dạng là bản <b>Tải bộ quy tắc hiện tại</b> đã sửa. Sai đuôi, tệp trống hay quá lớn thì báo ngay và chưa gửi đi; tệp chỉ lên máy chủ khi bấm <b>Kiểm tra tệp</b>. | Drag a file in or press the button to choose one .json file, up to 2 MB. A valid file is a <b>Download current rules</b> file you edited. A wrong extension, an empty file or a file that is too large is reported at once and not sent; the file goes up only when you press <b>Check file</b>. |
| `import.blocks.imErrors` | Nhập là tất cả hoặc không: một lỗi thì cả tệp bị từ chối và chưa nhập gì. Mỗi lỗi có câu giải thích, chỗ lỗi và nút <b>Sao chép</b> dòng kỹ thuật để gửi cho lập trình viên. <b>Tải báo cáo lỗi</b> lưu mọi lỗi vào một tệp .txt trên máy bạn. | Import is all or nothing: one error and the whole file is refused, nothing is imported. Each error has a sentence, its place and a <b>Copy</b> button for the technical line to send to the developer. <b>Download error report</b> saves every error to a .txt file on your computer. |
| `import.blocks.imDiff` | Ba thẻ <b>Thêm</b>, <b>Sửa</b>, <b>Xóa</b> đếm số đơn vị (một hồ sơ hoặc một phần cấu hình chung). Mở từng đơn vị để xem giá trị cũ và mới. Tệp là bộ đầy đủ thì hồ sơ không có trong tệp bị xóa: thẻ <b>Xóa</b> báo số đó và có khung cảnh báo ghi tên. | The three cards <b>Added</b>, <b>Changed</b>, <b>Removed</b> count units (one product type or one shared setting). Open a unit to see the old and new values. If the file is a full set, product types missing from it are deleted: the <b>Removed</b> card shows how many and a warning lists their names. |
| `import.blocks.imImpact` | App thử bộ quy tắc mới trên các sản phẩm đã kiểm và đếm sản phẩm đổi kết quả, theo từng mục kiểm (ví dụ từ Đạt sang Lỗi). Bấm tên sản phẩm để mở. Sản phẩm đã Done vẫn được đếm và có nhãn riêng. | The app tries the new rules on the checked products and counts those whose result changes, per check (for example from Pass to Fail). Press a product name to open it. Products already Done are counted too and carry their own tag. |
| `import.blocks.imConfirm` | Cần ghi lý do (tối đa 500 ký tự); lý do nằm trong Lịch sử cùng tên tệp. App sao lưu dữ liệu trước khi ghi. | A reason is required (up to 500 characters); it is kept in the History with the file name. The app backs up the data before writing. |
| `import.columns.impactTable.colItem` | Mục kiểm đổi kết quả; tên giữ tiếng Anh như trong bảng check của sản phẩm. | The check whose result changes; its name stays in English as in the product's check table. |
| `…colFrom` / `…colTo` | Kết quả hiện tại. / Kết quả nếu áp dụng bộ quy tắc mới. | The current result. / The result if the new rules are applied. |
| `…colProducts` | Số sản phẩm chuyển đúng như dòng này; ví dụ ở dưới, bấm tên để mở. | How many products move exactly like this row; examples below, press a name to open. |
| `import.controls.ctlDiscard` | Bỏ bản nháp và quay về bước chọn tệp; không có gì được ghi. | Drops the draft and goes back to choosing a file; nothing is written. |
| `import.numbers.numUnits` | Số trên ba thẻ là số đơn vị, không phải số chỗ đổi; số chỗ đổi nằm cạnh tên từng đơn vị. | The numbers on the three cards count units, not changes; the number of changes sits beside each unit's name. |
| `import.numbers.numImpact` | Chỉ tính các sản phẩm đã có kết quả kiểm ở lần quét gần nhất; sản phẩm chưa quét không nằm trong con số. | Only products with a result from the latest scan are counted; products never scanned are not in the figure. |
| `import.states.imNothing` | Tệp giống hệt quy tắc đang dùng nên không có gì để nhập. Chọn tệp khác. | The file is identical to the rules in use, so there is nothing to import. Choose another file. |
| `import.states.imStale` | Có người sửa quy tắc sau khi bạn kiểm tệp, nên kết quả cũ không dùng được nữa. Bấm <b>Kiểm lại tệp</b>. | Someone changed the rules after you checked the file, so the old result can no longer be used. Press <b>Check the file again</b>. |
| `import.states.imFailed` | Bạn vẫn áp dụng được, nhưng chưa biết ảnh hưởng. Bấm <b>Kiểm lại tệp</b> để tính lại. | You can still apply it, but you will not know the effect. Press <b>Check the file again</b> to work it out again. |
| `import.states.imDone` | Bấm <b>Xem trong Lịch sử</b> để thấy lần thay đổi vừa ghi, kèm lý do và tên tệp. | Press <b>See it in the History</b> to see the change just recorded, with its reason and file name. |

## 7. Kiểm chứng

**Unit** (`vitest.required.ts`): `import-flow-state` (mọi chuyển, `stale`/`conflict`, đặt lại), `import-file-problem` (đuôi, trống, quá cỡ, nhiều tệp; **hằng 2 MB bằng `MAX_RULE_FILE_BYTES` của server**), `issue-report-download` (đủ tên tệp, sha256 nếu có, thời điểm, mỗi lỗi 3 dòng, không HTML), `impact-view-model` (sắp Đạt→Lỗi trước, giới hạn ví dụ, nhãn Done), `confirm-change-dialog` (rỗng không gửi, 409 → trạng thái xung đột giữ lý do, focus trả về), parity khóa vi/en + guide coverage + guard chữ (có sẵn).
**E2E** (`rules-import.spec.ts`, worker thật, DB E2E chung → tệp chạy **sau** `rules-browser` theo thứ tự chữ; tệp thử dựng từ `GET /api/rules/export` lúc chạy, không để 100 KB trong repo):
1. *valid-partial*: chọn → Kiểm tra → thẻ Sửa 1 → tác động `done` (chờ tới `JOB_TIMEOUT_MS`) → Áp dụng không lý do ra câu lỗi + focus ô → có lý do → "Đã nhập xong" + link `/rules/history?set=N` mở đúng, nguồn "Nhập từ file", đúng lý do; DB đúng một bộ `import`. Cuối: hoàn tác qua API `{undoOf}` rồi áp dụng để trả quy tắc E2E về gốc.
2. *invalid-price*: sai kiểu/đuôi/trống/>2 MB ở client không gọi mạng; tệp lỗi giá → câu tiếng Việt + `unit › path` + "Sao chép" (clipboard) + **Tải báo cáo lỗi** (sự kiện `download`, nội dung có tên tệp + dòng kỹ thuật); không có nút Áp dụng; `rules_version` không đổi.
3. *full-removes-one*: thẻ "Xóa 1" + `Banner` ghi tên hồ sơ; hộp xác nhận nút "Áp dụng và xóa 1 hồ sơ"; Hủy → `rule_drafts` bản nháp `discarded` (qua "Bỏ tệp này"), quy tắc không đổi.
4. axe 0 serious/critical ở 3 trạng thái (đầu, lỗi, duyệt) + hộp xác nhận; 375px không cuộn ngang ở lỗi và duyệt.
`stale`/`failed`/`queued` của tác động không dựng được ổn định bằng luồng thật → kiểm bằng test render `impact-panel` với dữ liệu tĩnh, không có ảnh probe (ghi rủi ro).
**Probe (skill)**: chạy trên **bản chép** thư mục dữ liệu dev (`cp -R <dev> <scratch>`, `PDP_DATA_DIR=<scratch>`, xóa sau phiên; không DB của Vi), đi luồng thật bằng 3 tệp thử để chụp: đầu, lỗi, duyệt (+ full), hộp xác nhận, Xong; vi + `NEXT_LOCALE=en`; 375/768/1280/1920; `--stress` (đường dẫn/khóa dài, tên hồ sơ dài, 200 lỗi). ≤ 3 vòng tới khi danh sách `P` trống.

**Scope Contract**
- **Changed**: route mới + `components/features/rules-edit/{import,review}/**`, khóa `rulesEdit.*`, 1 nút/`actions` ở `/rules`, 3 câu chữ cũ nói "chỉ xem", hướng dẫn `/guide/rules`.
- **Impacted**: guide coverage + bold-names + `page-header-description-guard`, i18n parity + scanner, `rules-browser` (mô tả trang), `accessibility.spec`, `guide-screens.spec`, mọi trang `/rules*` (đổi `RulesPageFrame`).
- **Will verify**: `npm run typecheck && npm run lint`; unit ở trên + `tests/unit/{ui,i18n,pages/rules-standard-pages}`; `i18n:scan` trên file sở hữu; E2E `rules-import`, `rules-browser`, `accessibility`, `guide-screens` (Chromium, DB E2E riêng). Có **ghi dữ liệu quy tắc** (an toàn bắt buộc) → chạy `npm test` đủ + E2E trên, lấy mốc phase 02 đã commit.
- **Deliberately skipped**: parity/test quy tắc, worker, API — `git diff --name-only <base>..HEAD -- lib app/api worker scripts` phải rỗng (bằng chứng). Có chạm → chạy `npm test` đủ.

## 8. Điểm lệch so với spec phase / việc ở phase khác (không phải câu hỏi)

1. **Tên file chữ**: `rules-edit.json` / `rulesEdit`, không phải `rulesEdit.json`.
2. **sha256 không có trong câu trả lời của `POST /api/rules/drafts`** (chỉ `file: {fileName, scope, rulesVersion}`), mà báo cáo lỗi cần sha256 của tệp. Không tính ở trình duyệt (`crypto.subtle` không có khi app chạy http không phải localhost, sau này lên máy chủ). Đề nghị thêm `file.sha256` + `file.size` vào `outcomeBody`/`createRuleDraft` **ở phase 02 (chưa commit nên sửa được)**; không có thì báo cáo bỏ dòng sha256.
3. **Hình dạng API tác động là giả định từ phase 03**: `GET /api/rules/drafts/[id]` hiện trả `{draft, now}`; 03 phải thêm `impact: {status: queued|running|done|stale|failed, summary?}` với `summary` đúng `{products, changedProducts, transitions:[{item,from,to,count,examples≤20:[{handle,sku,title,collection?,done}]}], byArea, doneAffected, ms}`. Nút "Kiểm lại tệp" = gửi lại cùng `File` (không có API tính lại); có `POST …/impact` sau này thì đổi. Chưa rõ GET có trả tiến độ không → mặc định không thanh tiến độ.
4. **Câu "App đã sao lưu…" và "ghi một lần thay đổi kèm lý do"** đúng theo `apply-rule-draft.ts` (import/hoàn tác sao lưu trước, tay thì không); nếu 02 đổi thì sửa câu.
5. **Chưa có câu nói hành vi chưa chắc**: không viết "quy tắc mới dùng từ lần quét sau" vì chưa kiểm nơi nạp quy tắc của job; không viết gợi ý Hoàn tác (phase 08). Muốn thêm thì kiểm code trước.
6. `RulesPageFrame` (UI 10, `rules-reports/rules-section-tabs.tsx`) chưa có `actions`; phase 04 ghi "không đụng `rules-reports/**`". Thêm một prop tùy chọn 3 dòng là sửa nhỏ nhất; cách khác (tự dựng hàng nút ngay dưới các thẻ trong `page.tsx`) đặt nút lệch khỏi chỗ chuẩn (header, `shell.md`). Xem Q3.
7. **Spec đòi 5 bước đánh số; đề xuất 4 + "Xong" là trạng thái** (như `/image-check` coi "đã có batch" là trạng thái, không phải bước).
8. **Đường dẫn API** nằm ở `draft-api-client.ts` (cục bộ) thay vì `shared/api-client.ts` (file đó ghi "mọi endpoint ở đây và không đâu khác" nhưng là component dùng chung, phase trang không sửa). Gom về một chỗ khi phase 05–08 thêm đường thứ hai.
9. **Link "Hướng dẫn viết tệp" (`/guide/rule-file`)** không dựng ở phase 04 (trang chưa có): phase 09 thêm cùng lúc; ở 04 chỉ có "Xem hướng dẫn" tới `/guide/rules#import`.
10. **Phụ thuộc chuỗi**: 04 cần 02 **đã commit** (đang untracked ở `pdp-audit-web-rule-edit-02`) và 03 có `impact` trong GET; trước đó chỉ làm được phần lỗi/khác biệt/xác nhận.

## 9. Cần bạn quyết (5 câu, mỗi câu có đề xuất)

1. **Bấm Áp dụng khi tác động chưa tính xong?** Đề xuất: **khóa nút** khi `queued/running` (hiện dòng "Chờ tính xong ảnh hưởng rồi áp dụng"); mở khi `done` hoặc `failed` (kèm cảnh báo trong hộp xác nhận); khóa khi `stale`. Không có nút "bỏ qua chờ". Lý do: số sản phẩm đổi là thứ duy nhất chặn được nhập nhầm; mục tiêu tính ≤ 60 s.
2. **Nút Hoàn tác ở màn Xong?** Đề xuất: **không** ở phase 04; chỉ link "Xem trong Lịch sử". Hoàn tác có luồng riêng (xem khác biệt + tác động + lý do) ở phase 08 và dùng lại khối duyệt này; thêm cả nút lẫn câu hứa hoàn tác vào phase 08. Tránh hai lối vào cùng việc và không hứa nút chưa có.
3. **Nút ở đầu `/rules`**: đề xuất **hai nút** (Nhập tệp quy tắc chính + Tải bộ quy tắc hiện tại), "Tải lược đồ" và "Hướng dẫn viết tệp" đặt trong bước 1; kèm sửa nhỏ `RulesPageFrame` thêm prop `actions`. Ổn không? (Chọn "bốn nút ở header" nếu bạn muốn đúng spec; ở 375 sẽ thành bốn nút xếp chồng.)
4. **Toast khi nhập xong?** Spec phase đòi toast + khối "Đã nhập". Đề xuất: **bỏ toast**, giữ khối Xong (đã `role=status`, đang hiện, focus tới đó): skill ghi không báo hai lần khi danh sách đang trên màn. Lỗi trong hộp xác nhận cũng nói trong hộp, không toast.
5. **Tệp `full` xóa hồ sơ có cần gõ lại từ khóa để xác nhận không?** Đề xuất: **không**; đã có cảnh báo ghi tên + thẻ Xóa đỏ + nút "Áp dụng và xóa N hồ sơ" + sao lưu trước + hoàn tác (08). Gõ từ khóa chỉ thêm thủ tục cho một người dùng; nếu bạn thích an toàn hơn, chọn `thêm 4x`.
