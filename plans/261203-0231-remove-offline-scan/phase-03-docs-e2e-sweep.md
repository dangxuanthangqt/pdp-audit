# Phase 03 — Docs, E2E, quét sót

**Ưu tiên:** P2 · **Giờ:** 1.5h · **Trạng thái:** completed · Cần phase 01 + 02 · Plan: [plan.md](plan.md)

## File sở hữu
`README.md`, `docs/dev-setup.md`, `docs/spec/01-du-lieu-dau-vao.md`, `docs/design-system.md`, `docs/decisions/python-deviations.md`, `.claude/commands/check-images.md`, `.env.example` (comment), `tests/e2e/jobs-offline-429.spec.ts`, `tests/port-map.json`, `plans/261203-0211-cancel-background-jobs/phase-03-guide-docs-e2e.md` (chỉ tên spec mẫu).

## Bước
1. E2E: đổi tên `jobs-offline-429.spec.ts` → `jobs-429.spec.ts`, xoá ca đầu "offline rescan", giữ ca 429 (sửa comment đầu). Cập nhật tên file trong phase 03 của plan cancel nếu còn tham chiếu. `done-reopen.spec.ts` và `support/app-under-test-processes.ts`: chỉ sửa nếu dùng nút/payload offline.
2. `docs/dev-setup.md`: bỏ `--offline`, `--grid-id` ở bảng lệnh CLI và ví dụ; GIỮ `PDP_HOLIDAYS_OFFLINE`, `CONSTRUCTOR_URL` (đổi lời "offline scan" thành "chạy E2E không cần mạng").
3. `README.md` dòng 55 (bảng xử lý banner 429): bỏ "Scan offline or". `docs/spec/01-du-lieu-dau-vao.md` (~dòng 44, 83): bỏ đoạn "có thể quét offline", giữ ý "lần đọc trang bị lỗi không làm mất giá trị đã đọc". `docs/design-system.md` ~dòng 98: bỏ vế "an offline scan (`membersOffline`) writes no per-product detail".
4. `.claude/commands/check-images.md` bước 3: bỏ "(`--offline` if lovepop.com is blocking the tool)".
5. `docs/decisions/python-deviations.md`: thêm một dòng Port: quét offline (`scan --offline`) bị gỡ theo yêu cầu 03/12/2026; `members` giữ cho Check ảnh. `tests/port-map.json`: bỏ/đổi các mục trỏ tới test đã xoá; chạy test canh port-map (nó đòi mọi pytest id có chỗ ánh xạ — nếu đòi, đánh dấu "removed by decision" theo mẫu có sẵn).
6. Không sửa: `docs/business-rules/PROGRESS.md`, `docs/parallel-run-log.md`, `docs/image-check/IMAGE_CHECK_NOTES.md`, `plans/**` cũ, `.claude/agent-memory/**` (lịch sử); `rules/rules-seed.json:3807` (ghi chú dữ liệu mẫu, đổi sẽ lệch seed/golden): ghi "để nguyên" vào báo cáo.
7. Quét cuối: `grep -rIin "offline" . --exclude-dir={node_modules,.next,.git,plans,test-results,playwright-report}`; mỗi dòng còn lại phải thuộc danh sách giữ ở `plan.md` mục 2 (hoặc lịch sử đã liệt kê ở bước 6).
8. Cập nhật `docs/project-changelog.md` (nếu có) một dòng.

## Scope Contract
- **Changed:** docs, một spec E2E, `port-map.json`, deviations.
- **Impacted:** CI nightly (chạy E2E), test canh `port-map`.
- **Will verify:** `jobs-429.spec.ts` + `dashboard.spec.ts` + `guide-screens.spec.ts` (Playwright, một phiên theo quy ước repo); test port-map; `tsc` + `npm run lint` cho toàn bộ plan; grep cuối.
- **Deliberately skipped:** E2E còn lại (không đụng); bộ golden.

## Done khi
- E2E xanh, grep cuối chỉ còn dòng thuộc danh sách giữ, toàn bộ vitest xanh.
- Đã chạy `reviewer` trên diff của cả ba phase.
