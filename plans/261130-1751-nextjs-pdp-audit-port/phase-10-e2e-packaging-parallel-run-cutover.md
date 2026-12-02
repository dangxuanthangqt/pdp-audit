---
phase: 10
title: "E2E Playwright, đóng gói Windows, chạy song song với Python, cutover"
status: code complete (chờ việc người)
priority: P1
effort: 10h
depends_on: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
parallel_group: F
test_policy: "Playwright E2E luồng chính trên DB migrate (offline, không gọi lovepop.com); full suite + parity chạy lại trước cutover"
---

# Phase 10 — E2E, đóng gói Windows, chạy song song, cutover

## Status 01/12
- **Code complete** tại HEAD `28c3433` (main, chưa push). Chứng minh trên clean export: typecheck, lint, build, `npm ls` đều exit 0; `npm test` ×3 không lỗi (3819 passed, 18 skipped có điều kiện env); port-map 249/249; parity 1651/1651 0 diff; E2E 13/13 ×2 offline; compare:python 0 diff; Lighthouse a11y 100 và 100; launcher smoke ok; migrate chạy 2 lần idempotent; actionlint sạch.
- **Chưa xong (việc người):** Windows thật, remote CI, chạy song song, Vi xác nhận cutover. Owner và tiêu chí done xem `plan.md` → "What remains (human)".
- Working tree có thay đổi theme chưa commit của user (`theme-toggle.tsx`) làm 12 test UI đỏ (`matchMedia`); không thuộc HEAD.
- Nguồn: `plans/reports/tester-261201-1200-group-f-phase-10-final.md`, `plans/reports/reviewer-261201-1230-group-f-phase-10.md` (kèm Re-inspection). Hash commit lấy từ báo cáo, chưa đọc lại git trong phiên 01/12.

## Context Links
- Bản vẽ: "Chuyển đổi" bước 5 (chạy song song), "Cấu trúc dự án" (Start PDP Audit.bat)
- Python: `lovepop-pdp-audit/{Start PDP Audit.bat,setup.bat,audit.bat,README.md}`
- Report readiness: F3 (phụ thuộc PowerShell), B1–B5 blocker

## Overview
Chứng minh app mới làm được mọi việc hằng ngày của Vi, đóng gói để Vi bấm 1 lần là chạy (web + worker) trên Windows, chạy song song với bản Python cùng dữ liệu, rồi cutover theo checklist có đường lui.

## Key Insights
- Vi không phải dev, dùng Windows → 1 file `.bat`: kiểm Node 24, `npm ci` lần đầu, migrate DB, build nếu cần, start web + worker, mở trình duyệt.
- KISS: `scripts/start.ts` tự spawn 2 tiến trình con (`next start` + worker), chuyển tiếp log, tắt cả hai khi 1 cái chết — không thêm `concurrently`/pm2.
- Chạy song song: 2 app dùng **2 DB riêng** (Python giữ `audit.db`; app mới dùng DB migrate). Không cho 2 tool cùng gọi lovepop.com một lúc (429) → Python làm nguồn online, app mới chạy offline/cache, hoặc xen kẽ có kiểm soát.
- Review/Done Vi nhập trong thời gian song song phải về được app mới → migrate lại (idempotent) ngay trước cutover.

## Requirements
- E2E (Playwright, `@playwright/test` — runner thật trong repo):
  1. Dashboard hiện panel season, tile, thiếu giá tham chiếu, tuổi dữ liệu.
  2. Collections → mở `holiday-card-packs` → thứ tự grid đúng.
  3. Review 1 dòng + bulk 5 dòng → reload còn nguyên; badge "kết quả đã đổi" khi đổi status trong DB test.
  4. Done → sp ẩn; thay đổi giá trong DB test + chạy scan offline → mở lại với diff "price $19 → $24".
  5. Rescan offline → JobProgress tới done; giả lập 429 → job failed đúng thông điệp.
  6. Upload Odoo hợp lệ/không hợp lệ.
  7. Image check: Chuẩn bị (CDN stub) → đặt file results hợp lệ → Nhập → kết quả hiện; file sai → bị từ chối cả file.
  8. Export Excel tải được, mở được.
- Đóng gói: `Start PDP Audit.bat`, `setup.bat`, `scripts/start.ts`, `README.md` tiếng Anh đơn giản (setup + dùng hằng ngày) + đoạn tiếng Việt cho Vi.
- Chạy song song tối thiểu theo thời gian Vi chốt; mỗi ngày: so số FAIL/MANUAL/NO_REFERENCE theo collection giữa 2 bản (`scripts/compare-with-python.ts`).
- Cutover checklist + rollback.

## Architecture
```
Start PDP Audit.bat ─► node scripts/start.ts ─┬─► next start -H 127.0.0.1 -p 3000
                                               └─► node worker (tsx hoặc bản build)
                      └► mở http://localhost:3000
compare-with-python.ts: audit.db (Python, read-only) vs data/audit.db (mới) ─► báo lệch theo collection × status
```

## Related Code Files
Tạo (owner 10): `tests/e2e/{dashboard,collection-review,done-reopen,jobs-offline-429,odoo-upload,image-check,export}.spec.ts`, `tests/e2e/fixtures/**`, `scripts/{start,compare-with-python,export-reviews}.ts`, `Start PDP Audit.bat`, `setup.bat`, `README.md`, `docs/cutover-checklist.md`, `docs/parallel-run-log.md`.

## Implementation Steps
1. Seed DB E2E: migrate từ copy `audit.db` vào `PDP_DATA_DIR` tạm; chặn mọi request tới lovepop.com trong E2E (fail nếu có).
2. Viết 8 spec; chạy trên mac + windows CI.
3. `scripts/start.ts` + `.bat` + `setup.bat`; thử trên máy Windows sạch (không có build tools).
4. README + hướng dẫn backup/restore.
5. `compare-with-python.ts`; chạy song song, ghi log ngày vào `docs/parallel-run-log.md`.
6. Trước cutover: dừng Python, backup cả hai DB, migrate lại review/Done/image mới nhất, chạy full test + parity + compare.
7. Cutover: Vi dùng app mới; giữ Python nguyên (không xoá) làm đường lui ≥ 2 tuần.

## Todo List
- [x] Seed E2E + chặn mạng lovepop.com — 13/13 offline ×2 (01/12); egress tới host thật bị refuse 0 lần. Lưu ý: trình duyệt vẫn thử 438 request CDN Shopify/run và bị abort trong route test; định nghĩa "0 request" đã ghi ở `docs/dev-setup.md` (3ce7f10): 0 egress phía server, 0 request tới lovepop.com; request CDN của trình duyệt bị abort trước khi ra mạng.
- [ ] 8 spec E2E xanh (mac + windows) — mac: 13/13 xanh; windows: chưa chạy.
- [ ] start.ts + .bat + setup.bat, thử Windows sạch — `start.ts` đã smoke trên mac (health, job done, SIGINT exit 0, lock sạch, unlock, migrate ×2, export); `.bat` và Windows sạch chưa chạy.
- [ ] README — lệnh đã đối chiếu với package.json (reviewer 01/12); đoạn tiếng Việt và backup/restore chưa đối chiếu.
- [ ] compare-with-python + nhật ký chạy song song — script xong (0 diff sau migrate); chưa có ngày chạy song song nào.
- [ ] Cutover checklist + rollback, Vi xác nhận — checklist và rollback có; mục xác nhận của Vi còn trống (việc người).

## Success Criteria
Trạng thái 01/12: đạt phía server (0 egress tới lovepop.com; port 249/249; parity 0 diff). Chưa đạt: 8/8 trên windows-latest (chưa chạy remote), Windows sạch < 60 s, chạy song song, Vi xác nhận, 742 fingerprint ngay trước cutover (chưa có kết quả trong báo cáo).
- 8/8 E2E xanh trên windows-latest + mac; 0 request tới lovepop.com trong E2E.
- Trên Windows sạch: bấm `Start PDP Audit.bat` → trình duyệt mở app < 60 s (lần sau), worker nhận job.
- Chạy song song: mọi ngày so khớp hoặc mọi lệch có giải thích (rule đổi có chủ đích / dữ liệu mới).
- Full: 249/249 test port + parity 0 diff chưa giải thích + 742 fingerprint ngay trước cutover.
- Vi xác nhận chuyển bằng văn bản (ghi vào `docs/cutover-checklist.md`).

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| 2 tool cùng gọi site → 429 lâu | Cao | Cao | 1 tool online tại một thời điểm; app mới mặc định offline khi song song |
| Windows antivirus/đường dẫn có dấu cách | TB | TB | Test thư mục có dấu cách ("Lovepop_audit/…", "Start PDP Audit.bat"); dùng `path` API |
| Review nhập trên Python sau migrate bị mất | TB | Cao | Migrate lại idempotent ngay trước cutover; so đếm |
| Cutover giữa mùa cao điểm | TB | Cao | Cutover sau đợt lễ hoặc khi Vi chọn; Python giữ làm đường lui |
| Windows chưa chạy thật (launcher, .bat, CI windows-latest) | Cao | Cao | Chạy checklist "Windows: still to verify" trên máy Vi |

## Rollback
Dừng app mới → mở lại `Start PDP Audit.bat` của Python (không bị sửa). Review/Done nhập trên app mới sau cutover: xuất CSV bằng `scripts/export-reviews.ts` nếu cần nhập tay lại (chỉ làm khi thật sự rollback).

## Security Considerations
Server bind `127.0.0.1`; `.env` không vào git; backup trước mọi migrate; không bật auth (giai đoạn 1 đã chốt).

## Next Steps
Sau cutover: xử lý rule theo đường "Vi duyệt → sửa YAML → test → changelog"; giai đoạn 2 (Postgres, SSO, worker server) là plan riêng.

## Gate carry-over from phase 01 and group A follow-ups
Nguồn: phase-01 (deferred by user 30/11), reviewer-261130-2000/2100, tester-261130-2100. Owner: controller phối hợp Vi (máy Windows). Done khi: kết quả thật được ghi vào `docs/dev-setup.md` (ngày, phiên bản Windows, Node) và `docs/cutover-checklist.md`.
- **Windows smoke install** (deferred): `npm ci` không chạy node-gyp; worker claim noop; SIGINT thoát sạch. OPEN: chưa chạy trên Windows.
- **CI remote** ubuntu-latest + windows-latest xanh, `next build` chạy trên CI. OPEN: chưa có remote.
- Migrate hai lần trên Windows (idempotent). OPEN.
- N8: thử Ctrl+C và đóng console trên Windows (SIGBREAK, SIGHUP), xác nhận lock được nhả. OPEN: chưa chạy trên Windows.
- **FIXED — N7:** SHA-pin các `actions/*` (mọi `uses:` ghim SHA 40 ký tự, khớp tag trong comment); `timeout-minutes` trên mọi job và step (reviewer 01/12).
- **FIXED — eslint peer conflict:** `npm ls --all` exit 0; overrides ghim eslint 10, có lint canary (reviewer S5, 193f250).
- **FIXED — R4:** lỗi migrate nối driver message (reviewer 01/12 kiểm).
- R5: test tất định cho nhánh busy-retry và accept-after-complete. OPEN: không có bằng chứng trong báo cáo 01/12.
- **FIXED — R6:** `npm run worker:unlock` có, chạy đúng (exit 1 khi lock còn sống, exit 0 sau khi worker dừng).

## Follow-ups from group B review
Owner: implementer nhóm F (Windows: controller + Vi). Done: mục nằm trong checklist và gate xanh. Không có bằng chứng mới trong đợt 01/12 ngoài dòng Windows.
- Windows: `.gitattributes` đã phủ migrations, rules, config, docs business-rules; kiểm thật trên Windows. OPEN (Windows). Báo cáo tester: `.bat` có CRLF khi checkout.
- Checklist browser tay trong `docs/design-system.md`. OPEN.
- Đo cuộn bảng bản production. OPEN.
- Profile `getItemKey` inline (`data-table.tsx:114`). OPEN.
- Font Google cần mạng lúc build → cân nhắc `next/font/local`. OPEN.

## Follow-ups from group E review (01/12)
Nguồn: tester-261201-0900, reviewer-261201-0930 (phase 09). Mục 1–3 của reviewer do đề xuất bổ sung, chưa có trong danh sách controller.
- **FIXED (4df43f6) — test timing flaky:** `listing-table-speed` (ngưỡng 200 ms; đo 201,7 ms khi chạy đủ bộ, 211 ms khi tsc chạy song song) và debounce của `filter-bar`. Done: 3 lần chạy liên tiếp full required suite xanh trên clean export, không lỗi timing (đạt: `npm test` ×3, 0 lỗi, 01/12). Còn mở: cách xử lý chưa ghi vào `docs/dev-setup.md`.
- **FIXED — bản migrate có `prompt_version` NULL (742/742):** báo cáo accuracy theo phiên bản sẽ hiện nhóm "chưa có phiên bản". Đã ghi vào `docs/cutover-checklist.md` (cc4ee4a).
- **OPEN — Deviation 13 (fingerprint):** giữ fingerprint Python khi có, chỉ tính lại khi thiếu. Cần Vi chấp nhận. Owner: Vi (chấp nhận), controller (ghi checklist). Dòng chấp nhận đã có trong `docs/cutover-checklist.md` (cc4ee4a); còn chờ Vi ghi tên.
- **FIXED — Known limitations 7 và 8** (phase 09): có trong `docs/image-check/README.md` và `docs/cutover-checklist.md` (cc4ee4a).
- **FIXED (463a974) — reviewer medium 1, cache ảnh theo vị trí `NN`:** `sources.json` ghi URL từng file, đổi URL thì tải lại; manifest giữ nguyên. Python bug 7 + deviation 14. Vi chỉ cần biết, không phải quyết.
- **FIXED (4bbef46) — reviewer medium 2, CDN không giới hạn:** chỉ https, host trong `PDP_IMAGE_HOSTS` (mặc định `cdn.shopify.com`), redirect ≤ 3 có kiểm, tối đa 15 MB. Deviation 15.
- **FIXED (6f90ba5, 886ae6c) — reviewer medium 3, import chưa immediate:** test giữ khoá ghi xanh.
- **FIXED (12890d5, 110dec9, d31d0f3) — reviewer low 4, 5, 6.** Low 7, 8 ghi vào `docs/cutover-checklist.md` (cc4ee4a). Reviewer tái kiểm: SEALED 9.5.

## Follow-ups from group D review (01/12)
Owner: tester (đo, CI, E2E) · controller + Vi (Windows, cutover checklist) · implementer nhóm F (code). Nguồn: tester-261201-0500, reviewer-261201-0530, phần phase 08 và 05 đã nêu.
- **Lighthouse a11y ≥ 95** trên Dashboard và Collection detail (chuyển từ phase 08). Owner: tester. Đo 01/12: Dashboard 100, Collection 100 (production, Lighthouse 13.6.0). Đã ghi vào `docs/dev-setup.md` (3ce7f10).
- **Đo tương tác filter** trên collection 500 sp × 17 dòng (chuyển từ phase 08): < 200 ms trên Chrome thật. Owner: tester. Đo 01/12 trên collection 758 sp: gõ tìm 319–382 ms (miss; có debounce 250 ms cố ý), checkbox 106–120 ms, select 98–137 ms. OPEN: quyết định nới ngưỡng có ghi chú hay hạ debounce (`components/data-table/filter-bar.tsx:20`) rồi đo lại.
- **Nightly CI với `large/`**: OPEN. Negative path đã chứng minh (`PDP_REQUIRE_LARGE=1` fail khi thiếu input); positive path chưa chạy: chưa có remote, chưa có `PDP_ODOO_XLSX`/secret.
- **Check-access nhánh PowerShell** (Windows, `Invoke-WebRequest`): OPEN, chờ Windows.
- **Migration guard** (jobs/reviews/signoffs, `--force`): có trong `docs/cutover-checklist.md` mục Step 6. OPEN: Vi xác nhận.
- **FIXED — Seam `CONSTRUCTOR_URL`:** đọc từ env (`lib/fetch/fetch-config.ts`); E2E offline chạy với stub local (2 request constructor, 0 egress tới host thật).
- **FIXED — Test guard GET `/api/jobs` và `/api/jobs/[id]`** (W6) và **chuẩn hoá `/api/rules`** (W8): `jobs-get-routes-guard-matrix.test.ts`, `rules-route-name-is-not-a-path.test.ts` nằm trong `npm test` xanh.
- **Favicon**: OPEN. Có `app/icon.svg` và test `favicon-brand-colour`; chưa ghi nhận việc thấy favicon trên 10 trang trong trình duyệt.
- **Tối ưu tùy chọn:** payload listing 571 KB, dashboard ~225 ms. OPEN, không chặn cutover; chỉ làm nếu đo thấy chậm trên máy Vi.
- **FIXED — Nợ mức thấp S5, S6, S11:** ghi nhận trong `docs/cutover-checklist.md` mục "Accepted low debts".
- **FIXED — `polite-client.ts` < 200 dòng:** 163 dòng; suite xanh.

## Follow-ups from group C review
Owner: tester (nightly CI) · controller + Vi (restore `large/` trên máy có dữ liệu) · implementer nhóm F (packaging, split file). Nguồn: tester-261201-0200, reviewer-261201-0230 (W10, S-notes).
- **Nightly CI với `large/` đã khôi phục:** OPEN. Xem mục nightly ở group D. Done: job nightly xanh ít nhất 1 lần, có log; job skip thì fail, không skip im lặng (đạt phần "fail, không skip": test `nightly-golden-inputs-required`).
- **FIXED — Packaging:** trace đủ `assets/spelling`, `rules`, `config`; launcher smoke chạy từ thư mục ngoài project và đọc đủ file (01/12). Đạt phần "chạy từ thư mục khác"; chạy trên Windows: OPEN.
- **FIXED — Tách `lib/fetch/polite-client.ts`:** 163 dòng (< 200); test polite-client xanh.
