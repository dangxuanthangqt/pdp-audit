# Phase 08 — Lịch sử: lọc người sửa / nguồn, hoàn tác trên màn hình

## Context Links
- `pdp-audit-web/lib/views/{rule-history-read-model,rule-history-filter}.ts` (lọc `unit`, `source`, `page`, `set`)
- Trang (UI 10): `app/(pages)/rules/history/page.tsx`, `components/features/rules-reports/{rule-history-table.tsx,rule-history-view-model.ts,recent-rule-changes.tsx}`
- Phase 02 `undo-draft.ts` (`POST /api/rules/drafts {undoOf}`), khối duyệt 04

## Overview
Priority P2 · 6h · completed. Read model (RED trước) + UI trên trang có sẵn.

## Key Insights
- Read model đã có lọc `source` theo `RULE_CHANGE_SOURCES` → nguồn mới (02) tự hợp lệ; thiếu lọc `actor` + danh sách người sửa (DISTINCT).
- Bộ lọc nguồn cho Vi: hai lựa chọn chính "Nhập từ file" / "Sửa tay" (+ "Hoàn tác", và các nguồn hệ thống hiện theo nhãn đã có, không chữ "Python").
- Hoàn tác chỉ hiện nút khi bộ có bản nháp `applied` (nguồn `import|ui|undo`); bị chặn → nút vẫn bấm được, kết quả nêu bộ chặn + đường tới chúng (không ẩn lý do).
- Hoàn tác đi đúng khối duyệt 04 (khác biệt + tác động + lý do + sao lưu) — không có đường tắt.

## Requirements
1. `rule-history-filter.ts`: tham số `actor` (chuỗi ≤ 100, phải nằm trong DISTINCT actor; lạ → bị từ chối như `unit`), `source` nhận nguồn mới.
2. `rule-history-read-model.ts`: lọc `actor`; `listActors()`; mỗi bộ thêm `undoable: boolean`, `undoneBy?: setId`, `undoOf?: setId`, `sourceRef` hiển thị (tên tệp, sha256 rút gọn 12 ký tự).
3. UI: thanh lọc (người sửa, nguồn, đơn vị) giữ trên URL; cột "Tệp" cho bộ nhập; nút "Hoàn tác bộ này" → `POST drafts {undoOf}` → bị chặn: câu + danh sách bộ chặn; được: khối duyệt 04 → áp dụng → toast + đường tới bộ `undo` mới.
4. Bộ đã hoàn tác: nhãn "Đã hoàn tác bởi #N".

## Architecture / Data flow
```
/rules/history?actor&source&unit&page ─► filter (kiểm) ─► read model (Drizzle, tham số hoá) ─► bảng
Nút Hoàn tác ─► POST /api/rules/drafts {undoOf:id} ─► blocked{sets} | draft ─► review panel (04) ─► apply(reason)
```

## Related Code Files
- Tạo: `components/features/rules-edit/history/{history-filter-bar,undo-change-set-button,undo-blocked-notice}.tsx`, `tests/unit/views-extra/rule-history-actor-filter.test.ts`, `tests/e2e/rules-history-undo.spec.ts`.
- Sửa: `lib/views/{rule-history-filter,rule-history-read-model}.ts`, `components/features/rules-reports/{rule-history-table.tsx,rule-history-view-model.ts}`, `app/(pages)/rules/history/page.tsx`, `messages/{vi,en}/rulesEdit.json` (khoá `history.*`, tuần tự sau 04), `tests/e2e/accessibility.spec.ts`.
- Không đụng: `lib/rules/**`, `app/api/**`.

## Implementation Steps
1. RED unit: lọc actor, actor lạ bị từ chối, `undoable` đúng theo nguồn + bản nháp, `undoneBy`.
2. Read model + filter.
3. UI → RED E2E: nhập tệp → hoàn tác → quy tắc bằng trước (kiểm qua `/api/rules/export`); sửa tay A rồi B cùng hồ sơ → hoàn tác A bị chặn bởi B; lọc "Sửa tay" chỉ còn bộ `ui`.
4. Skill cổng nhỏ → probe trên bản chép → §8.

## Todo List
- [ ] Lọc người sửa + nguồn mới (read model)
- [ ] `undoable`, liên kết hoàn tác
- [ ] Thanh lọc + nút hoàn tác + thông báo bị chặn
- [ ] E2E + axe

## Success Criteria
- Unit + E2E 3 kịch bản xanh; axe 0 serious/critical ở `/rules/history` có lọc.
- Hoàn tác = 1 bộ `undo` + 1 backup; xuất sau hoàn tác == xuất trước bộ bị hoàn tác.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit (SQLite `:memory:`) | lọc, `undoable` | Read model |
| E2E | hoàn tác thành công/bị chặn, lọc | Luồng thật |
| axe | trang có lọc + hộp duyệt mở | WCAG AA |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Vi tưởng hoàn tác bị lỗi khi bị chặn | M | L | Câu nêu bộ chặn + "hoàn tác bộ mới hơn trước" |
| Lọc actor chậm khi lịch sử dài | L | L | Index `actor` nếu đo thấy chậm (migration riêng, không làm trước) |

## Rollback
`git revert`; read model thêm trường, không đổi trường cũ.

## Security Considerations
Tham số lọc kiểm theo danh sách hợp lệ; truy vấn tham số hoá; hoàn tác đi qua guard API của 02.

## Next Steps
10 docs.

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-08`, nhánh `rule-edit-phase-08`, nền 9d246ee = phase 01–07)
- **Dựng theo đề xuất đã duyệt** (`phase-08-ui-gate-proposal.md`: 20 dòng ✓, không mục 3b nào; Q1(a) trang `/rules/history/[id]/undo`, Q2(a) sửa lib hoàn tác hai bước (dòng 14), Q3(a) hoàn tác của hoàn tác dùng cùng nút, Q4(a) nút ở đầu chi tiết của lần đang mở, Q5(a) lọc Người sửa + Nguồn + Đơn vị, Q6(a) một phase 5 commit). Câu hướng dẫn băng bị chặn dùng biến thể Q2(a) (`blocked.next`); câu `blocked.manual` vẫn dùng khi có lần chặn không hoàn tác được (nâng cấp...). **Không đổi API** (`app/api`, `worker`, `scripts` không bị chạm).
- **Commit 1 — lib hoàn tác (an toàn bắt buộc)**: `undo-draft.ts` tính `drifted` trước; chỉ khi có đơn vị lệch mới tìm "lần mới hơn" và chỉ trong các đơn vị lệch: có → `UNDO_BLOCKED` (`blockedBy[].units` chỉ gồm đơn vị lệch), không có → `UNDO_DRIFT`; không lệch → cho hoàn tác. **RED thấy trước khi sửa (3 test đỏ)**: (1) sửa A rồi B cùng hồ sơ, hoàn tác B, hoàn tác A → quy tắc về bản gốc; (2) một lần sau đụng đơn vị nhưng để nguyên như lần này ghi → không chặn; (3) `an undo can be undone` mở rộng: sau khi làm lại (hoàn tác của hoàn tác) thì hoàn tác lần đầu được. Các ca chặn thật vẫn chặn: #3 rồi #4 cùng hồ sơ (test "refused while a later change set touched the same unit") và ngay sau một lần hoàn tác (test "an undo can be undone", đoạn đầu; `rules-drafts-api-flow` giữ nguyên, vẫn xanh). **Đổi test cũ có chủ ý**: chỉ **một** test thật sự phải đổi — "a later upgrade set that touched the unit blocks too" dùng dòng giả không đổi dữ liệu nên sau khi sửa không còn chặn; nay dòng nâng cấp đi kèm đổi dữ liệu thật (đổi `grp`), tên test thành "...really changed the unit...". Test thứ hai đề xuất ("the set it reversed can then not be undone again") **vẫn đúng** ngay sau hoàn tác nên giữ và nối thêm ca sau khi làm lại. Test `rules-drafts-api-flow` không cần đổi.
- **Commit 2 — read model + lọc (dòng 1–7, 17)**: `HistoryFilter.actor` (phải thuộc `DISTINCT actor`, lạ → `rejected`; `parseHistoryFilter` tham số thứ ba tùy chọn, không có = không người nào hợp lệ), `listActors`, `ChangeSetRow` = tóm tắt + `unitCount` + `undoable/undoneBy/undoOf` (`rule-history-undo-state.ts`: hai truy vấn, chuỗi hoàn tác theo bộ nhớ), `rule-history-source-ref.ts` (ba dạng + dạng lạ), thứ tự Nguồn bằng hằng `HISTORY_SOURCE_ORDER` ở view model (không đổi `RULE_CHANGE_SOURCES` vì thuộc `lib/rules`), ô "Người sửa" (select gốc), dòng `role="status"` đếm kết quả, `ChangeSetOrigin` ở cột Nguồn (link mở lần liên quan), `loadRuleHistory` đóng im lặng một `set` có thật nhưng không khớp bộ lọc (chỉ số không có thật mới vào `rejected`), en `Undone` → `Undo`. RED thấy: `all.sources` (thứ tự). Các test lib commit 2 viết **sau** mã (không thấy đỏ riêng, trừ kỳ vọng thứ tự Nguồn và `rejected` của `set`). **Sửa kỳ vọng test cũ có chủ ý**: `filter` có thêm `actor: null` (4 chỗ trong `rule-history-read-model.test.ts`, 1 trong `load-rule-standard.test.ts`); dòng "set của Vi không khớp bộ lọc đơn vị" nay không còn `rejected: ['set']` mà đóng im lặng.
- **Commit 3 — giao diện Lịch sử (dòng 8)**: `UndoChangeSetLink` ở đầu chi tiết của lần đang mở (câu "Lần #N đã đổi n đơn vị (m mục)", thêm câu "hoàn tác đưa lại cả các đơn vị đó" khi đang lọc đơn vị; nút-liên-kết "Hoàn tác lần này"; hoặc câu lý do khi app tự ghi; hoặc "Đã hoàn tác bởi lần #N" + link mở).
- **Commit 4 — trang hoàn tác (dòng 9–13, 15)**: route `/rules/history/[id]/undo` (404 khi id không phải số 1–9 chữ số hoặc không có lần đó; lần app tự ghi/đã hoàn tác chỉ hiện giải thích, **không POST**); `UndoFlow` POST `{undoOf}` đúng một lần (cờ `useRef`, test dưới `StrictMode`), dùng lại `ProfileReviewSteps` qua prop `copy?: ReviewStepsCopy` (mặc định = chữ cũ, test hồ sơ/nhóm chung và `review-copy` ghim), `ReviewCopy` thêm `reasonLabel/title/applyLabel/applyRemovingLabel`; `postUndoOf`; `UndoRefusalNotice` (blocked kèm danh sách + link mở/hoàn tác, drift, notPossible, alreadyUndone, invalid + `IssueList`, nothing; tiêu đề nhận focus); `UndoDoneBlock` (không toast, ghi chú sao lưu không hứa khôi phục); rời trang xóa bản nháp (dùng `useProfileLeaveGuard` với `dirty: false`); `onBlocked` ở lúc áp dụng hiện băng `invalid` và xóa bản nháp. `ProfileReviewSteps.onApplied` nay nhận thêm `backup` (đối số thứ hai, nơi gọi cũ không đổi).
- **Commit 5 — chữ + guide + E2E (dòng 16, 18–20)**: guide: route `/rules/history/[id]/undo`, phần `undo` mới (8 hàng, 1 điều khiển, 1 trạng thái), lịch sử thêm `ctlActor`, `ctlUndo`, `hiUndone`, `hiNotUndoable` (không nhãn: câu quá dài), sửa `colSource`, `colOpen`, `ctlSource`, `numSets`, `purpose.edit/origin`. E2E 5 kịch bản trong hai spec + helper `support/rules-undo-files.ts` + 2 URL axe ở `accessibility.spec.ts`.
- **Lệch so với đề xuất / nhiệm vụ (có lý do)**: (a) chữ vi/en **đi cùng commit dùng nó** (2: `rules.history.*`; 3 và 4: `rulesUndo`; 5: guide) thay vì dồn hết vào commit 5, để từng commit tự xanh; (b) thêm khóa ngoài bảng §4: `rules.history.origin.hash`, `rulesUndo.intro.*`, `rulesUndo.failed.*`, `rulesUndo.review.*`, `rulesUndo.conflict.*`, `blocked.item/open/undo/more`, `invalid.title/body`, `nothing.title/body`, `scopeFiltered`; (c) băng từ chối là `<section>` có `<h2>` nhận focus, không dùng `Banner` (Banner cảnh báo mang `role="alert"`, tiêu đề không focus được); (d) E2E tách hai file cho dưới 200 dòng, tên `rules-undo-history*.spec.ts` (xếp sau `rules-shared-edit*`; đề xuất ghi `rules-history-undo`, sẽ xếp trước `rules-profile-edit`); (e) E2E: đã có `changeFromOutside` (chỉ đổi `group`, `rules-profile-page.ts`) nên thêm `editProfile` tổng quát, `importFile`, `putRulesBack` (ghi lại **đúng** snapshot bằng một lần đổi của "người khác" thay vì hoàn tác từng lần), hai URL axe của `accessibility.spec` dùng lần đầu tiên của DB (lần app tự ghi: spec đó chạy trước mọi lần sửa của người), còn axe cho trạng thái có lần của người nằm trong kịch bản 4; (f) option của ô "Người sửa" không có `lang="en"` (FilterBar dùng `<option>` gốc, không nhận thuộc tính ngôn ngữ cho từng lựa chọn); (g) link "Hoàn tác lần #N" trong danh sách lần chặn hiện cho nguồn `import/ui/undo` (gần đúng như `undoable`; trang đích tự nói nếu không được).
- **Cổng**: xem dưới (số thật ở cuối phần này).
- **File chạm ở nhiều commit** (để tách hunk): `components/features/rules-reports/rule-links.ts` (c2: `actor`; c3: `undoHref`), `rule-history-table.tsx` (c2: `ChangeSetOrigin`; c3: `UndoChangeSetLink` + `filter` trong `Pick`), `load-rule-standard.ts` (c2: `actor`/đóng `set`; c4: `loadRuleUndo`), `messages/{vi,en}/rules-undo.json` (c3: `link/scope/scopeFiltered/notPossible/alreadyUndone`; c4: phần còn lại), `messages/{vi,en}/index.ts` (c3), `tests/unit/pages/rules-history-page.test.ts` (c2: ba `describe` đầu; c3: `describe('opened change set')`, helper `appId` trong `rules-history-fixtures.ts`), `tests/unit/rules-edit/no-forbidden-words.test.ts` (c3). **`components/features/guide/guide-screen-pages.ts`: dòng `routes` nên chuyển lên c4** (nếu không `guide-screens-coverage` đỏ ở c4: thêm route `app/(pages)/rules/history/[id]/undo/page.tsx` mà chưa có trong registry); phần còn lại của guide ở c5.
- **Cổng (số thật)**: `typecheck` sạch; `lint` sạch; `i18n:scan` trên `components/features/{rules-edit,rules-reports,guide}` + `app/(pages)/rules` sạch; `npm test` đủ **349 file xanh + 3 bỏ qua / 5 188 test xanh + 15 bỏ qua** (nền phase 07: 342 / 5 146; **+7 file, +42 test**); `npm run build` xanh (có `/rules/history/[id]/undo`); E2E `rules-undo-history*` + rules-profile-edit + rules-shared-edit* + rules-import* + rules-browser + accessibility + guide-screens + rules-odoo-values-and-notes **78 xanh** (3,9 phút; chạy khi 5 kịch bản còn trong một file, trước khi tách hai file); `npm run test:e2e` đủ **96 xanh** (4,7 phút; nền phase 07: 89 = +5 kịch bản +2 URL axe), DB E2E riêng, `E2E_PYTHON_DB` = golden copy, `E2E_SKIP_BUILD=1` sau `npm run build`. `git diff --name-only` + file chưa theo dõi dưới `lib/**`, `app/api`, `worker`, `scripts`: chỉ `lib/rules/edit/undo-draft.ts`, `lib/views/rule-history-{filter,read-model,source-ref,undo-state}.ts`; không có `lib/checks/**`, `app/api/**`, `worker/**`, `scripts/**`. Không file mã nào ≥ 200 dòng. `plans/reports/*.log` (log E2E) nằm ngoài git theo yêu cầu (thư mục `plans/` chưa theo dõi: đừng `git add`).
- **Việc xem tay (chưa thấy bằng mắt; không có trình duyệt MCP)**: 375/768/1280/1920, vi + `NEXT_LOCALE=en`, trên bản chép dữ liệu đã có vài lần sửa (tạo bằng chính app/API): (1) `/rules/history`: thanh lọc 3 ô xuống dòng ở 375, dòng đếm, cột Nguồn (chip "Mở", tên tệp dài, sha), đầu chi tiết (câu phạm vi, nút "Hoàn tác lần này" ≥44px, câu "app tự ghi", "Đã hoàn tác bởi"), tên người dài; (2) `/rules/history/<id>/undo`: tiêu đề + đường dẫn dài ở 375, khối "Lần thay đổi #N", "Đang tính thay đổi…", khối duyệt (3 thẻ, bảng tác động, nút khóa + câu chờ), hộp xác nhận (cuộn ở 375, nút đỏ khi xóa hồ sơ), băng bị chặn (danh sách các lần chặn, chip, nhiều đơn vị), băng lỗi quy tắc (`IssueList`), khối Xong (hai nút xuống dòng), trạng thái lỗi mạng + "Thử lại". Đã kiểm bằng máy: axe 0 serious/critical (E2E, tương phản thật) trên lịch sử có lọc + một lần mở, trang hoàn tác ở khối duyệt, hộp xác nhận và băng bị chặn ở 1440 và 375; không cuộn ngang ở 375 cho các trang đó. Chưa kiểm: trình đọc màn hình đọc dòng `role="status"` khi bộ lọc đổi; dev server ở strict mode thật (đã kiểm một POST trong jsdom dưới `StrictMode`).
- **Không làm / ghi nhận**: docs (`docs/`) để phase 10 (docs impact: minor: nút hoàn tác trên màn hình, `UNDO_BLOCKED` chỉ còn khi đơn vị thật sự lệch). Tốc độ: không chỉ mục mới (đề xuất đã đo). `undoable` ở bảng là gần đúng (không biết lần chặn trước khi bấm).
- **Sửa theo review (02/12, chưa commit)** (`pdp-audit-web-rule-edit-08/plans/reports/reviewer-261202-rule-edit-phase-08.md`; duyệt, 0 critical):
  - **W1** (`undo-draft.test.ts`, +2 test, **không lộ lỗi trong `undo-draft.ts`**, không đổi lib): (a) lần nhiều đơn vị, một lần sau đổi cả hai rồi một lần khác đưa đơn vị thứ hai về đúng như lần đầu ghi → `UNDO_BLOCKED` với `blockedBy[].units` chỉ gồm đơn vị còn lệch (lần chỉ đụng đơn vị đã khôi phục không có mặt); (b) tên test ghi rõ **QUYẾT ĐỊNH CÓ CHỦ Ý**: một lần sau đưa đơn vị về bằng tay đúng ảnh lần đầu ghi thì hoàn tác lần đầu được (khối duyệt + lý do bắt buộc là chốt chặn; ghi vào docs phase 10).
  - **W2** `undo-flow.tsx` `restart()`: đặt cờ `useRef` và đặt `STARTING` ngay (khối duyệt và nút biến mất ngay, không còn nút để bấm lần hai) rồi mới xóa bản nháp cũ và POST. Test viết trước: hai lần bấm "Tính lại" liền nhau (`fireEvent`) → **đỏ trên mã cũ**, nay đúng một DELETE và đúng một POST mới.
  - **S1** dòng đếm: có lọc thì "N lần thay đổi khớp bộ lọc." (`resultCount`), không lọc thì "N lần thay đổi." / en "N change sets." (`resultTotal`); test trang và (không đổi) kịch bản E2E có lọc.
  - **S2** `key={set.id}` ở `<UndoFlow>`.
  - **S3** tiêu đề riêng cho từng lý do (`rulesUndo.refusal.title.{notPossible,drift,alreadyUndone}`): "Lần #N không hoàn tác được" / "Dữ liệu sau lần #N đã bị sửa ngoài app" / "Lần #N đã được hoàn tác" (en tương ứng); bị chặn giữ "Chưa hoàn tác được lần #N". Sửa kỳ vọng ở `rules-undo-page.test.ts`, `undo-flow.test.ts`, hai chỗ E2E (`rules-undo-history-filters.spec.ts`, `accessibility.spec.ts`). S4 bỏ qua theo yêu cầu.
  - **Manifest**: thêm `refusal.title.*` vào `rules-undo.json` và `resultTotal` vào `rules.json` (vi/en); `undo-blocked-notice.tsx` có bảng `TITLES`; không file mới. Với cách chia 4 commit của bạn: các thay đổi trên rơi vào commit 1 (W1: `undo-draft.test.ts`), 2 (S1: `rules.json`, `history/page.tsx`, `rules-history-page.test.ts`), 3 (W2, S2, S3: `undo-flow.tsx`, `[id]/undo/page.tsx`, `undo-blocked-notice.tsx`, `rules-undo.json`, các test undo) và 4 (`accessibility.spec.ts`, `rules-undo-history-filters.spec.ts`).
  - **Cổng sau sửa theo review**: `typecheck`, `lint`, `i18n:scan` sạch; `npm test` đủ **349 file xanh + 3 bỏ qua / 5 191 test xanh + 15 bỏ qua** (+3 test so với trước review); `npm run build` xanh; E2E `rules-undo-history*` + accessibility + guide-screens **55 xanh** (1,5 phút); `npm run test:e2e` đủ **96 xanh** (4,7 phút), `E2E_PYTHON_DB` = golden copy. Trước khi chạy đã kiểm không còn tiến trình Playwright/vitest nào của worktree này. Diff dưới `lib/**`, `app/api`, `worker`, `scripts` không đổi so với trước (vẫn chỉ `undo-draft.ts` và 4 file `lib/views/rule-history-*`).
