# Combobox có tìm cho 7 ô chọn dài: sáu bài học từ phiên làm việc

**Date**: 2026-12-02 01:40
**Severity**: medium
**Component**: pdp-audit-web — `components/ui/combobox.tsx`, FilterBar, report-form, image-check, Playwright E2E
**Status**: ongoing

## What Happened

Thêm `Combobox` (Radix Popover 1.3.1 + cmdk 1.1.1), lọc không phân biệt hoa thường và dấu tiếng Việt (kể cả `đ`). Áp dụng cho 7 ô dài: Collection (report-form, prepare-step), Mùa, Check và Configuration (listing FilterBar), Đơn vị (`/rules/history`), File nhập. 8 ô ngắn giữ `<select>` theo quyết định của user.

Hai commit: `6636378` (primitive, 10 file) và `f74244d` (áp dụng, 13 file). Reviewer 9/10, không có lỗi critical, evidence SEALED. Typecheck, lint, unit 4444 passed (lần chạy cuối, sau đợt sửa của reviewer; 4442 là lần trước đó), build xanh, Playwright 18/18 ở lần chạy lại sạch và 15/15 sau đợt sửa.

## The Brutal Truth

Đến lúc cần commit thì hai commit đã nằm trên repo, author "Hoàng Vi", 01:36. Một session khác chạy trên cùng repo, và đúng lúc đó tôi đang chạy Playwright. Kết quả là một lần E2E đỏ 4 spec, mất cả buổi điều tra một lỗi không nằm ở code.

Cái làm tôi khó chịu nhất là các lỗi còn lại đều đoán được từ trước. Brief của planner ghi 15 lệnh `selectOption`, grep ra chỉ có 1. Plan ghi `text-muted` cho placeholder, mà token này là màu nền. Phần "xong" của plan còn lại việc thử tay 6 ô còn lại.

## Technical Details

- Run 1 (exit 1): `14 passed, 4 failed`. Ba spec (accessibility `/rules/shared`, done-reopen, jobs-offline-429) chỉ báo `ENOENT` trên `test-results/.playwright-artifacts-*`. Collection-review báo `toHaveValue('NEEDS_FIX')` với "element(s) not found".
- Chạy lại 4 spec riêng: exit 0. Bộ 7 spec: exit 0, 18 passed.
- `styles/tokens.css:4-5`: `--muted` đổi thành `--muted-foreground`. `text-muted` là nền, chữ phụ phải dùng `text-muted-foreground`.
- Inspection verdict: "substring name match could hit the open search input; fixed with exact: true". cmdk gắn `role="combobox"` lên chính ô tìm, nên khi popover mở có hai combobox.
- 4442 (tester, trước đợt sửa) và 4444 (`temper-results.json`, lần chạy cuối) đều đúng ở thời điểm của nó; số cuối là 4444.
- Dòng `searchable` trong mục FilterBar của `docs/design-system.md` nằm trong commit `6636378` (`git log -S"searchable: true"`).

## What We Tried

- Chạy E2E hai lần song song trên cùng repo. Lần 1 vô hiệu. Playwright xoá `test-results/` và cả hai run dùng port cố định.
- Sửa `toHaveValue(handle)` thành `toHaveText(nhãn đầy đủ)`. Nút không còn `value`, nên assertion cũ không còn đúng nghĩa.
- Truyền option `''` "Chọn collection…" vào form bắt buộc. Placeholder không bao giờ hiện, vì option khớp và được vẽ bằng màu chữ chính. Reviewer bắt được, đã sửa kèm assertion RED→GREEN.

## Root Cause Analysis

Không có khoá giữa các session trên cùng một repo. Ai cũng có thể chạy Playwright hoặc commit khi người khác đang làm.

Brief của planner gộp số unit và E2E thành một con số, không đếm theo thư mục. Vocabulary được chép từ skill (`text-muted`) mà không đối chiếu với `tokens.css`. Với option `''`, tôi coi nó như placeholder mà không kiểm tra cách `Select` vẽ nó.

## Lessons Learned

1. Một lần Playwright tại một thời điểm trên một repo. Trước bước commit chạy `git log --oneline -3` để xem có commit lạ không.
2. Đếm theo thư mục trước khi viết brief: `grep -rl selectOption tests/e2e | wc -l`.
3. Chữ phụ dùng `text-muted-foreground`. Trước khi dùng một token, đọc `styles/tokens.css`.
4. Chọn trigger bằng tên chính xác (`exact: true`). Testing Library so khớp chuỗi đã chính xác sẵn.
5. Form bắt buộc chọn không truyền option `''`.
6. E2E cần `E2E_PYTHON_DB=plans/261201-1558-evondevkit-ui-ux-redesign/dev-data/python-golden-copy.db`. `lovepop-pdp-audit/data/audit.db` không qua được kiểm MANIFEST sha256 (ghi theo ghi chú phiên, chưa chạy lại ở đây).

## Next Steps

- Main agent, trước khi đóng plan: đã kiểm: hai commit đủ các sửa cuối, dòng docs FilterBar đã commit, số test cuối 4444. Còn: thử tay 6 ô còn lại khi tiện.
- Tester: thử tay 6 ô còn lại, gõ không dấu khớp tiêu đề tiếng Việt; đo kích thước trên `/design-system`.
- Owner: user quyết định có chấp nhận đổi `toHaveValue` thành `toHaveText` không.
- i18n plan `261201-1739`: trích chữ mới của `combobox.tsx` và 6 chỗ gọi.
- Sửa plan `phase-01` từ `text-muted` thành `text-muted-foreground` để lần sau không copy lại.

**Status:** ongoing
**Summary:** Combobox và 7 ô dài đã xong về code, test xanh sau khi chạy lại sạch. Còn mở: thử tay 6 ô còn lại. Bài học chính: một Playwright tại một thời điểm trên mỗi repo, và đếm trước khi viết brief.
