# Phase 08 — Spec nghiệp vụ, dev-setup, cutover checklist

## Context Links
- `docs/spec/README.md`, `01-du-lieu-dau-vao.md` (§5, §6), `02`–`04`, `06-mo-rong-quy-tac.md`
- `docs/dev-setup.md` (đoạn "byte-identical copies"), `docs/cutover-checklist.md`, `docs/decisions/python-deviations.md`
- `docs/spec/` hiện **chưa track** trong git (`?? docs/spec/`, 01/12): phase này commit nó nếu vẫn chưa track.

## Overview
Priority P2 · gần xong (`3697d69`; còn README trang `/rules` chờ UI phase 10, chủ dự án duyệt 06) · 8h (06 viết lại + mục tiêu tương lai, ~42 tiêu đề ở 02–04, README, dev-setup, cutover, 1 test). Sau phase 07 và UI phase 10 (phần mô tả trang). Văn bản nghiệp vụ: không tên hàm/kiểu TypeScript; tên file, khoá dữ liệu và lệnh được nêu.

## Requirements
**06 viết lại thành "Chuẩn quy tắc chung"**. **Giữ nguyên** §2 mẫu đặc tả mục kiểm tra mới (thêm dòng "Mã quy tắc"), §3 mười nguyên tắc, §4 quy trình thay đổi quy tắc (sửa chỗ nhắc file cũ), §5 câu hỏi mở; chỉ đánh số lại. Nội dung mới:
1. **Nơi lưu**: quy tắc chấm sản phẩm (hồ sơ loại sản phẩm, tham số chung) nằm trong **cơ sở dữ liệu của app**; mọi thay đổi được ghi lịch sử (ai, khi nào, đơn vị, trường, giá trị cũ → mới, lý do, nguồn). Danh mục quy tắc (mã, mục đích, kết quả) do lập trình viên giữ cùng chương trình; Vi xem được và (plan sau) thêm ghi chú/quyết định. Bản sao lưu DB gồm cả quy tắc.
2. Ba lớp và vì sao. 3. Mã quy tắc: định dạng, không đổi/không dùng lại; `active`/`disabled` (= đã gỡ khỏi code, giữ mã).
4. Hồ sơ loại sản phẩm: từng trường; 8 cách tính giá; giá trống "không bán bản này" / "chưa xác nhận"; nhóm; yêu cầu mô tả; mỗi mục có quyết định riêng (ai, ngày, nguồn, ghi chú).
5. Tham số chung: 8 nhóm (ngưỡng, từ khoá tiêu đề, đặt tên, chính tả, người nhận, bảng cột Odoo, mùa vụ, bubble nhập tay), mỗi khoá dùng cho mã quy tắc nào.
6. **Hai cách làm, tách bạch**:
   - **Hiện tại (tới cutover)**: Python là nguồn. Vi sửa file quy tắc của công cụ Python như bây giờ và gửi qua thư mục dùng chung; lập trình viên chạy đồng bộ, app nhập vào CSDL thành một lần thay đổi có nguồn "đồng bộ từ Python"; không ai sửa quy tắc trực tiếp trong app. Sau cutover và trước khi có màn hình sửa: lập trình viên đổi quy tắc theo yêu cầu, vẫn ghi lịch sử.
   - **Mục tiêu (plan sau cutover, CHƯA LÀM — đánh dấu rõ)**: Vi tự thêm/sửa/xoá và nhập quy tắc trên màn hình (một người dùng, máy của Vi, không đăng nhập); báo lỗi ngay tại ô đang sửa; xem trước bao nhiêu kết quả sẽ đổi trước khi lưu; lịch sử và hoàn tác; nhập/xuất Excel bảng giá.
7. **Đường thêm / sửa / xoá** (mỗi việc: ai làm, ở đâu, kiểm gì, nghiệm thu; cột "hiện tại" và "mục tiêu"):

| Việc | Hiện tại | Mục tiêu (plan sau) | Cần lập trình viên |
|---|---|---|---|
| Thêm / sửa / xoá loại sản phẩm (giá, gói, mẫu tên, Cover/Inside, title variant, giá MANUAL) | sửa ở Python → đồng bộ | Vi làm trên màn hình, ghi quyết định | – |
| Đổi tham số chung (ngưỡng, thương hiệu, từ được phép, người nhận) | như trên | như trên | – |
| Đổi danh sách không audit | – | – | đổi chương trình + hồ sơ `audited` |
| Thêm cách tính giá mới (method thứ 9) | đặc tả | đặc tả | code + schema + mục catalog `PRICE-REF-*` + parity |
| Thêm / sửa quy tắc (điều kiện, trạng thái) | đặc tả (mẫu §2) | như cũ | code + catalog (`purpose`, `outcomes`) + spec cùng commit + parity |
| Ngừng quy tắc | quyết định | quyết định | gỡ code; `status: disabled`, `code: removed`; mã giữ |
| Ghi chú/quyết định cho một quy tắc catalog | báo lập trình viên | Vi ghi trên màn hình (lưu CSDL theo mã, plan sau) | – |

8. Kiểm tra khi nạp: bảng code (phase 05) bằng lời nghiệp vụ; cái nào chặn kiểm tra, cái nào chỉ cảnh báo; sau cutover thêm 4 lỗi chặn (gói chồng nhau, bó thẻ + hoa trùng, danh sách không audit lệch, tiêu đề cột Odoo trùng); CSDL không có quy tắc, hoặc bản cập nhật quy tắc nạp lỗi → mọi kiểm tra tạm dừng, quy tắc đang dùng vẫn xem được, Vi báo lập trình viên hoặc khôi phục bản sao lưu.
9. **Spec ↔ catalog đồng bộ theo nội dung**: catalog là chủ của `purpose` và `outcomes`; mỗi quy tắc có một mục spec chứa mã trong tiêu đề, câu "Mục đích:" chép nguyên `purpose`; tập trạng thái trong bảng kết quả của mục == tập `outcomes` (hai chiều; test dưới bắt).

**01:** §5 = hồ sơ `audited: false`; §6 thay bảng file bằng: quy tắc trong CSDL (bảng nào chứa gì, bằng lời nghiệp vụ), catalog trong chương trình; **không còn file cấu hình nào ngoài CSDL** (mùa vụ, bubble nhập tay, bảng cột Odoo đều trong CSDL, có lịch sử; spec 05 §9 Part A và mục bubble nói nguồn là CSDL), 9 bản sao Python là đầu vào đồng bộ tới cutover; §6.1 giá trị tham số dẫn tới trang Quy tắc. **02/03/04:** gắn mã vào từng mục (ví dụ "§9.1 `odoo_msrp` (PRICE-ODOO-MSRP)") + dòng "Mục đích:"; chỗ nhắc 4 file rules cũ đổi sang hồ sơ + tham số chung. **README:** mục 7 + liên kết trang Quy tắc **theo đúng các trang UI phase 10 (plan 261201-1558) đã dựng** (tên tab, route, khối; phase 08 `blockedBy` UI phase 10 cho phần này; phần spec không nói tới trang làm trước được): theo loại sản phẩm, danh mục quy tắc, **Cấu hình chung** (`/rules/shared`: ngưỡng, từ khoá, đặt tên, chính tả, người nhận, cột Odoo, mùa vụ, bubble nhập tay), lịch sử. Spec 06 và 01 §6 trỏ tới trang Cấu hình chung khi nói tham số chung.
**dev-setup:** `0000_init` **đóng băng** từ plan này (bỏ câu ~134 «sửa tại chỗ tới bản phát hành đầu»): chỉ thêm migration đánh số, không sửa 0001 sau khi đã commit (mọi DB đã áp bản nháp sẽ báo `IncompatibleSchemaError`); `db:check-migrations` trước khi phát hành bản có migration mới; thứ tự gỡ (dừng app → `db:rollback-rules` → revert); `pre-migrate-*` không tự xoá. `rules:sync` (chép 9 file, nhập vào CSDL, bộ thay đổi `python-sync`, không đổi thì không ghi); quy trình đồng bộ 4 bước (sync → parity đỏ đúng chỗ → `run-all.py --twice` → một commit bản sao + golden); app tự nhập khi bản sao đổi (khởi động); `db:rollback-rules`; `RULES_EMPTY`/`RULES_STALE` (thông điệp cho Vi; lập trình viên đọc `meta.rules_import_error`, sửa, build lại hoặc `rules:sync`); test live skip khi vắng Python. **cutover-checklist:** Step 6 sau khi dừng Python, trước migrate: `npm run rules:sync` → `npm run rules:check` → `npm test`; kiểm `/rules/history` có bộ đồng bộ cuối; sau xác nhận của Vi: phase 09. Rollback sau 09: quy tắc đổi trong app phải chép tay sang Python.

## Phạm vi thêm 2026-12-01
- **dev-setup "Cách đổi cấu trúc quy tắc"** (quy trình): (1) sửa schema zod của loại đơn vị; (2) tăng `CURRENT_SCHEMA_VERSION` của loại đó; (3) thêm đúng một bước `{kind, from, to, upgrade}` vào `rule-upgrade-steps.ts` (thuần, không I/O); (4) thêm test cho bước với payload thật của phiên bản cũ (lấy từ `rules:export` hoặc DB chép); (5) tăng `IMPORTER_VERSION` nếu bộ nhập đổi; bước nâng cấp luôn theo **một loại đơn vị** — tách/gộp đơn vị = loại đơn vị mới + đổi bộ nhập; (6) `npm test` + cổng tương đương + parity; (7) lần khởi động đầu trên mỗi máy tạo một bộ thay đổi `upgrade`; không bao giờ sửa/xoá bước đã phát hành; bản app cũ gặp CSDL mới hơn sẽ dừng kiểm tra với `RULE_SCHEMA_TOO_NEW` (khôi phục backup hoặc cập nhật app).
- **dev-setup "Định dạng tệp quy tắc"**: JSON của `rules:export` là định dạng xuất/nhập duy nhất (`scope: full|partial` — `full` cho phép xoá đơn vị vắng, `partial` không bao giờ xoá; nhập so `rules_version` của CSDL lúc đọc, tệp cũ thay nguyên đơn vị; `format_version`, `schema_version` từng đơn vị, `decision` từng mục, thứ tự ổn định); quy trình nhập của plan sau (gộp → kiểm cả bộ → bộ thay đổi `import`); `rules:export` để sao lưu/đọc tay. Bỏ dòng `PDP_COLLECTION_CHILDREN_FILE` (~115), ghi: biến cũ nếu còn đặt chỉ gây cảnh báo.
- **dev-setup "Giá trị Odoo mới"**: báo ở đâu, `npm run odoo:ack-values`, lần đầu là baseline.
- **Spec 01**: §3 bảng cột Odoo nay lưu trong CSDL (có lịch sử, đồng bộ từ Python tới cutover, sửa trên màn hình ở plan sau); §3.x mới "Giá trị Odoo mới" (8 trường, khi nào báo, ai xác nhận; không đổi kết quả kiểm tra); §6.2 giữ "nạp Odoo vẫn chạy khi quy tắc khác lỗi", thêm "trừ khi CSDL chưa có bảng cột".
- **Spec 06**: thêm một dòng "phiên bản cấu trúc" (quy tắc lưu kèm phiên bản; khi app đổi cấu trúc, dữ liệu cũ được nâng cấp tự động và ghi lịch sử) bằng lời nghiệp vụ.

## Related Code Files
- Sửa: `docs/spec/05-ket-qua-review-va-done.md` (§9 Part A dòng ~155 nhắc `config/seasons.yaml` → đơn vị mùa vụ trong CSDL; mục bubble nhập tay), `docs/dev-setup.md` dòng ~226 (`calendar_max_age_days` nay ở đơn vị `shared/seasons`), `.env.example` đã do phase 06 xoá biến (dev-setup bỏ dòng ~115 cho khớp); `docs/spec/{README,01-du-lieu-dau-vao,02-kiem-tra-gia,03-kiem-tra-ten,04-kiem-tra-mo-ta-va-hinh-anh,06-mo-rong-quy-tac}.md`, `docs/dev-setup.md`, `docs/cutover-checklist.md`.
- Tạo: `tests/unit/rules/spec-and-catalog-in-sync.test.ts`.
- Không sửa: `docs/business-rules/**` (bản sao Python), `docs/pdp-check-mechanism.html`.

## Implementation Steps
1. 06 mới. 2. 01, 02–04, README. 3. dev-setup + cutover. 4. Test đồng bộ: (a) tập mã trong `docs/spec/*.md` == tập mã catalog (hai chiều); (b) với mỗi quy tắc `active`: tìm tiêu đề spec chứa mã (không dùng anchor/slugger), mục đó chứa nguyên văn `purpose`, tập trạng thái trong bảng của mục == tập `status` của `outcomes`. 5. Nếu `docs/spec/` chưa track: commit riêng `docs(spec): track business spec` trước commit thay đổi.

## Todo List
- [x] 06 chuẩn chung (nơi lưu CSDL + lịch sử, hiện tại/mục tiêu, bảng thêm/sửa/xoá)
- [x] 01, 02–04 (README: chỉ còn liên kết trang /rules)
- [x] dev-setup + cutover
- [x] Test spec ↔ catalog
- [x] Commit `docs/spec/` (`c6bdcb7`)

## Success Criteria
- `npx vitest run --config vitest.required.ts tests/unit/rules/spec-and-catalog-in-sync` xanh; `npm test` xanh.
- `grep -n "retail_prices.yaml\|bundle_prices.yaml\|naming_rules.yaml\|description_rules.yaml" docs/spec/*.md` chỉ còn trong phần "hiện tại (tới cutover)" / lịch sử.
- Chủ dự án đọc 06 trả lời được "thêm một loại thẻ mới thì làm ở đâu, hôm nay và sau khi có màn hình sửa; xem ai đổi giá ở đâu" (ghi tên + ngày duyệt vào báo cáo).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Spec lệch catalog | M | M | Test theo nội dung (purpose + outcomes) |
| Người đọc nhầm hiện tại với mục tiêu | M | M | Bảng có cột "hiện tại"/"mục tiêu"; mục tiêu đánh dấu CHƯA LÀM |

## Rollback
`git revert` commit docs (giữ commit track `docs/spec/`).

## Security Considerations
Không có.

## Câu hỏi mở cho chủ dự án
Ghi chú (không cần quyết): kết quả kiểm tra không mang mã quy tắc (đổi dạng kết quả = ngoài phạm vi), nên người duyệt đi từ dòng FAIL tới mã qua check item + trang Quy tắc.

1. ĐÃ QUYẾT (chủ dự án, 2026-12-01): `disabled` chỉ ghi nhận quy tắc đã gỡ khỏi code; không có công tắc lúc chạy.
2. ĐÃ QUYẾT (chủ dự án, 2026-12-01): chủ dự án duyệt các dọn dẹp đổi hành vi sau cutover (gộp danh sách chính tả, xoá gói Little Blooms không dùng, gộp giá Advent/Adventure Boxes, `audited: false` thay danh sách trong code); làm gộp một plan riêng, có parity trước/sau.
3. ĐÃ QUYẾT (chủ dự án, 2026-12-01): Vi gửi file quy tắc đã sửa qua **thư mục dùng chung** (Drive/OneDrive). Lập trình viên (người, không phải tool) chép các file đó vào `../lovepop-pdp-audit` trên Mac rồi chạy quy trình đồng bộ; script không bao giờ ghi vào thư mục Python. Đối chiếu sha với thư mục dùng chung mỗi tuần trong lúc chạy song song.
4. ĐÃ QUYẾT (chủ dự án, 2026-12-01): xuất lại golden thuộc phạm vi, dạng quy trình trong dev-setup (không code mới); đồng bộ chỉ commit cùng golden mới, chưa xuất được thì hoãn đồng bộ.
5. ĐÃ QUYẾT (chủ dự án, 2026-12-01): máy nghiệm thu là Mac dev (golden lớn, DB Python pristine, venv cho `run-all.py`, `audit-frozen.db` của phase 06). CI chỉ chứng minh phần sample.

## Ghi chú từ phase 03 (đã làm)
- dev-setup + checklist cutover: trước khi giao bản có migration 0001, chạy `npm run db:check-migrations -- --db <bản chép>` trên DB chạy song song của Vi. Bản chép làm bằng `npm run db:backup` **của bản đang cài trên máy đó** (bản mới mở DB qua app sẽ áp 0001 trước khi chép); không chép file thô khi app đang chạy (thiếu dữ liệu WAL).
