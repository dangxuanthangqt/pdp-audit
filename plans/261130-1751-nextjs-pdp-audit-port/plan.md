---
title: "Port PDP Audit sang Next.js (logic 1:1 từ bản Python)"
description: "Viết lại tool lovepop-pdp-audit thành app Next.js + worker, port nghiệp vụ 1:1, chứng minh bằng golden fixtures + parity trước khi thay thế."
status: in-progress
priority: P1
effort: 126h
branch: main
tags: [nextjs, port, parity, sqlite, drizzle, worker, ui]
created: 2026-11-30
updated: 2026-12-01
work_type: feature
spec_waived: "Bỏ qua spec SDD (Recommended)"
blocks: [261202-0025-rule-import-and-editing]
---

# Port PDP Audit sang Next.js

App mới: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/pdp-audit-web/` (cạnh `lovepop-pdp-audit/`; bản Python **không được sửa**, Vi vẫn dùng suốt mùa Christmas). Đặc tả = code + 249 test Python; kiến trúc = `PDP Audit – Bản vẽ app.html`. Rule chỉ đổi SAU khi parity xanh.

## Phases

| Phase | Name | Status |
|---|---|---|
| 00 | [Golden fixtures từ Python](phase-00-golden-fixtures-from-python.md) | completed |
| 01 | [Scaffold Next.js + SQLite + worker skeleton](phase-01-scaffold-nextjs-sqlite-worker.md) | completed (Windows smoke + CI remote hoãn → phase 10) |
| 02 | [Rules, contracts, py-compat, port 249 test (red)](phase-02-rules-contracts-py-compat-test-port.md) | completed (01/12, group B) |
| 03 | [Fetch layer + OdooSource](phase-03-fetch-layer-and-odoo-source.md) | completed (group C, SEALED 9.5; `docs/decisions/html-parser.md` chưa xác minh) |
| 04 | [Port 17 check + parity harness](phase-04-checks-port-and-parity-harness.md) | completed (group C, SEALED 9.5; parity 140.369/140.369 local) |
| 05 | [Worker jobs, scan, season, CLI](phase-05-worker-jobs-scan-season-cli.md) | completed (group D, 01/12) |
| 06 | [Review/Done, read models, API, migrate, backup](phase-06-review-signoff-read-models-migration.md) | completed (group D, SEALED 9.5) |
| 07 | [UI shell + design system](phase-07-ui-shell-design-system.md) | completed (cuộn bảng bản production chưa đo → phase 10) |
| 08 | [UI pages](phase-08-ui-pages.md) | completed (group D; Lighthouse và đo filter → phase 10) |
| 09 | [Image-check flow (ai-queue + /check-images)](phase-09-image-check-flow.md) | completed (group E, 01/12; Vi ký phần migration/data còn chờ) |
| 10 | [E2E, đóng gói Windows, chạy song song, cutover](phase-10-e2e-packaging-parallel-run-cutover.md) | code complete (HEAD `28c3433`, chưa push); chờ việc người |

Tiến độ: **10/11 completed** (00–09) · phase 10 **code complete**, còn việc người · cập nhật 01/12.
Đường găng: người, không phải code. Windows thật, remote CI + secrets, chạy song song, Vi sign-off, Vi xác nhận cutover.

Bằng chứng phase 10 (group F): `plans/reports/tester-261201-1200-group-f-phase-10-final.md`, `plans/reports/reviewer-261201-1230-group-f-phase-10.md` (kèm Re-inspection, SEALED 9). Hash commit lấy từ báo cáo; git chưa đọc lại trong phiên 01/12.

## Decisions (30/11 – 01/12)
- Khoá như Python: `check_results`, `image_checks` theo **handle**; `reviews`, `signoffs` theo product key (`sku` hoặc handle).
- Timestamp: giờ local naive `isoformat(seconds)` qua `lib/db/time.ts`. `PDP_TIMEZONE` phải bằng múi giờ máy khi chạy song song.
- `odoo_products.data_types` lưu kiểu Python để fingerprint khớp.
- Chính tả: word list pyspellchecker 0.9.1 (MIT), khớp 100% `unknown()`; nspell là phương án dự phòng.
- Schema YAML strict; lỗi rule nêu rõ file + key path; scan/check job từ chối khi rule invalid (W4).
- Upload Odoo: web chỉ lưu file + `xlsx-archive-guard`, worker validate (W1).
- Bảng ảo đo chiều cao dòng thực (W9). Retry-After HTTP-date giữ như Python.
- Windows smoke và CI remote: user hoãn, gate chuyển sang phase 10.
- Commit: tác giả theo git config cục bộ.
- **01/12 (user), nhóm D:** (1) migrate có guard, chạy đè khi đã có dữ liệu app (jobs/reviews/signoffs) cần `--force`; (2) holiday refresh là job, dashboard chỉ đọc cache (`calendar_stale`); (3) Host guard cho trang qua `proxy.ts`.
- **2026-12-01 (sign-off người dùng):** guard bảo mật (Origin/Host, C1) và migration guard; secret header chỉ từ env, không log/cache, từ chối http tới host không loopback.
- **Gen-gate:** rebuild-spec chạy SAU phase 10 (user đổi từ sau 08).

## Bằng chứng nhóm D (đã đóng)
- `plans/reports/tester-261201-0500-group-d-phase-05-06-08.md`, `reviewer-261201-0530-group-d-phase-05-06-08.md` (REWORK 7.8, 1 critical C1). C1 đã sửa trong `lib/jobs/request-guards.ts`.
- `evidence/group-d/` đã có; đóng 01/12.

## Blocker và rủi ro (sống)
| Mục | Owner | Đường gỡ | Trạng thái |
|---|---|---|---|
| Windows chưa chạy thật (launcher, 2 file .bat, CI windows-latest, check-access PowerShell) | controller + Vi | Checklist "Windows: still to verify" trong `docs/dev-setup.md` | mở, chặn cutover |
| GitHub remote chưa có; code chưa push | controller | Tạo remote, đặt secret/variable, push; tách commit test khỏi commit start/migrate | mở, chặn CI và nightly |
| Cloudflare secret header | IT | cấp header qua env | mở, không chặn port |
| Snowflake/Odoo API · Shopify Admin token · Constructor public key | IT/data | cấp quyền | mở, không chặn port |
| 6 câu hỏi nghiệp vụ | Vi | trả lời vào `clarifications.md` | mở; port giữ MANUAL |
| Sign-off Vi: migration/data phase 09 | Vi | đối chiếu số đếm sau migrate | mở, chặn cutover |
| Working tree đỏ: 12 test `matchMedia` (theme toggle chưa commit) | user | guard `matchMedia` hoặc stub trong Vitest setup | mở; không ảnh hưởng HEAD |
| Filter gõ tìm 319–382 ms, mục tiêu 200 ms | controller + Vi | nới mục tiêu có ghi chú, hoặc hạ debounce 250 ms rồi đo lại | mở, không chặn cutover |
| 2 tool cùng gọi lovepop.com → 429 | controller | 1 tool online một lúc; app mới offline | mở, áp dụng khi song song |

## What remains (human)
1. **Windows smoke:** Owner Vi + controller. Làm theo `docs/dev-setup.md` "Windows: still to verify". Done: mỗi dòng có ngày, bản Windows, Node, kết quả; `.bat` chạy hai lần; Ctrl+C, X, Ctrl+Break đều `worker:unlock` = "No worker lock is set".
2. **GitHub remote, CI, nightly:** Owner controller. Đặt secret `GOLDEN_LARGE_URL`, variable `GOLDEN_LARGE_SHA256` (archive gồm `large/`, `audit-golden-pristine.db`, `odoo-export.xlsx`). Done: `ci.yml` xanh trên ubuntu-latest + windows-latest; nightly `workflow_dispatch` xanh ≥ 1 lần có log.
3. **Chạy song song:** Owner Vi (chọn thời lượng) + controller (chạy compare). Done: `docs/parallel-run-log.md` có mỗi ngày: "0 differences" hoặc mọi lệch có giải thích.
4. **Vi sign-off:** Owner Vi. Done: (a) migration/data group E/F `humanSignedOff`; (b) deviation 13 được chấp nhận, ghi tên trong `docs/cutover-checklist.md`; (c) mục "Vi's written confirmation" có ngày, tên, câu xác nhận.
5. **Cloudflare secret header:** Owner IT. Done: header đặt qua env, không log, không cache.
6. **Câu hỏi mở cho Vi:** Owner Vi. Done: trả lời vào `clarifications.md`:
   - Múi giờ cố định cho season/ngày lễ (tên TZ cụ thể, để đặt `PDP_TIMEZONE`).
   - Thời lượng chạy song song.
   - Golden `odoo_msrp` VB10713 (`enchantingly-eerie-halloween-wreath-and-sentiment-set-for-niece`) đổi PASS → FAIL so với 2026-11-17: do rule mới hay do dữ liệu Odoo?

## Việc agent/controller còn mở (không cần người quyết, trừ mục 1–2)
- **Định nghĩa "0 request" (E2E):** `docs/dev-setup.md` dòng 278 viết "no request reaches … the Shopify CDN" nhưng trình duyệt thử 438 request CDN/run và bị abort. Owner tester. Done: một câu định nghĩa "request" đo bằng gì; chỉ liệt kê host thật đã bị chặn.
- **Đo và ghi số:** Lighthouse 100/100 và số đo filter vào `docs/dev-setup.md`. Owner tester. Done: hai mục có số.
- **Cutover checklist:** thêm `prompt_version` NULL, Known limitations 7–8, dòng deviation 13 (chờ Vi). Owner controller. Done: có dòng trong `docs/cutover-checklist.md`.
- **Quyết định filter 200 ms:** owner controller + Vi (xem blocker). Done: như blocker.

## Ngoài phạm vi (giai đoạn 2)
Deploy cho team: Postgres, SSO, job queue phía server, ai-queue khi worker ở server, Dockerfile chạy thật. Giữ thiết kế không chặn đường này (Drizzle, không SQL riêng SQLite ngoài pragma).

## Success (toàn plan)
249/249 test port xanh (đạt) · parity 0 diff chưa giải thích (đạt, 1651/1651) · 742 image fingerprint khớp (chưa có bằng chứng 01/12) · migrate 271 review, 742 image check, 24 bubble (review 271 đạt; image check và bubble chưa đối chiếu lại 01/12) · Vi xác nhận sau chạy song song (chưa).
