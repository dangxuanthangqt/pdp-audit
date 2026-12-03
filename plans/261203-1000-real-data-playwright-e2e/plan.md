---
title: "Bộ E2E Playwright chạy trên dữ liệu thật (bản sao CSDL + lovepop.com thật)"
description: "Bộ Playwright riêng, chỉ chạy khi gọi tay: chép CSDL thật vào thư mục tạm, quét 1-2 collection nhỏ trên lovepop.com thật, kiểm bất biến của quy tắc, quét, review/Done, xuất Excel, tải Odoo, dashboard."
status: in-progress
priority: P2
effort: 17.5h
branch: test/real-data-e2e
tags: [e2e, playwright, testing, real-data, scan, rules]
created: 2026-12-03
work_type: deliverable
spec_waived: "Chỉ thêm bộ kiểm thử, không đổi nghiệp vụ; hành vi cần kiểm đã có trong docs/business-rules và bộ E2E offline."
relatedPlans: [261130-1751-nextjs-pdp-audit-port, 261202-0025-rule-import-and-editing, 261202-2229-rule-editing-usability-for-non-tech, 261203-0211-cancel-background-jobs]
blockedBy: []
blocks: []
---

# Bộ E2E trên dữ liệu thật

App `pdp-audit/` (git root, `main`). Bộ `tests/e2e` hiện có chạy OFFLINE trên snapshot vàng (stub + chặn mạng): giữ nguyên, không sửa file nào trong đó. Plan này thêm bộ thứ hai `tests/e2e-real/`: bản sao CSDL thật `data/pdp-audit.db` + lovepop.com / Constructor.io / Shopify CDN thật, chỉ đọc, ít request.

## Quyết định đã chốt (không mở lại)
1. "Dữ liệu thật" = bản sao nhất quán của `data/pdp-audit.db` (kể cả `-wal`) bằng `VACUUM INTO` qua kết nối `readonly` (dùng `backupDatabase` của `lib/migrate/backup.ts`), vào thư mục tạm. Không bao giờ ghi vào file gốc.
2. Quét đi mạng thật, tối đa 2 collection nhỏ (chọn tự động hoặc `E2E_REAL_COLLECTIONS`), tốc độ của app (2 req/s, `MAX_REQUESTS_PER_SECOND`). `CF_SECRET_HEADER_*` lấy từ `.env.local` nếu có.
3. Opt-in: `playwright.real.config.ts` + `npm run test:e2e:real`. Không vào CI, không vào `npm run test:e2e`.
4. Khẳng định bằng bất biến (UI == read model == CSDL; quét xong có kết quả từng sản phẩm; đổi quy tắc → đổi kết quả; hoàn tác → trả lại), không cứng số liệu.
5. 429/Cloudflare: kiểm trước (preflight) + cầu dao giữa chừng; mặc định skip có lý do rõ, `E2E_REAL_STRICT=1` thì fail. `retries: 0`.
6. Build vào thư mục riêng (`PDP_NEXT_DIST_DIR=.next-e2e-real`) để không đè `.next` mà app đang chạy của người dùng (cổng 3000) đang dùng.

## Phases
| # | Phase | Việc | Giờ | Trạng thái |
|---|-------|------|-----|-----------|
| 1 | [Hạ tầng chạy thật](phase-01-real-run-infrastructure.md) | config, bản sao CSDL + làm sạch, chốt an toàn, env, distDir, global setup | 4h | done |
| 2 | [Fixture, preflight 429, chọn collection](phase-02-fixture-preflight-and-targets.md) | `test` riêng, allowlist host, cầu dao 429, chọn collection | 2.5h | done |
| 3 | [Dashboard + quét](phase-03-dashboard-and-scan-specs.md) | dashboard == read model; quét thật, bất biến kết quả | 3h | done |
| 4 | [Review, Done, xuất Excel](phase-04-review-done-export-specs.md) | OK/Cần sửa/Đã sửa, bulk, Done/mở lại, Excel == read model | 2.5h | done |
| 5 | [Quy tắc](phase-05-rules-edit-recheck-undo-spec.md) | sửa quy tắc → ảnh hưởng → check lại đổi kết quả → hoàn tác trả lại | 3h | done |
| 6 | [Odoo thật, docs, chạy xác nhận](phase-06-odoo-upload-docs-and-verification.md) | tải file Odoo thật, `docs/dev-setup.md`, 2 lần chạy xanh | 2.5h | pending |

## Phụ thuộc
Tuần tự 1 → 2 → 3 → (4, 5) → 6. Phase 4 và 5 không chung file nhưng chung CSDL lúc chạy (1 worker, chạy theo tên file `NN-*.spec.ts`), nên vẫn làm lần lượt để dễ gỡ lỗi. Không file nào hai phase cùng sửa.

## Luồng dữ liệu
`data/pdp-audit.db(+wal)` --readonly VACUUM INTO--> `<tmp>/pdp-e2e-real-*/data/pdp-audit.db` --làm sạch (worker_lock, job chờ/chạy)--> `next start` (cổng trống) + worker --quét--> lovepop.com/Constructor/CDN thật --> `check_results` của bản sao --> spec so UI với read model / SQL trên bản sao --> teardown xoá thư mục tạm.

## Scope Contract (cả plan)
- **Changed:** thêm `playwright.real.config.ts`, `tests/e2e-real/**`; sửa `package.json` (1 script), `next.config.ts` (`distDir` theo env), `.gitignore`, `eslint.config.mjs`, `tsconfig.json` (exclude), `docs/dev-setup.md`.
- **Impacted:** `next.config.ts` là config dùng cho build thật (safety-critical: config) → mặc định không đặt env thì phải giống hệt cũ; bộ E2E offline dùng chung `tests/e2e/support/*` (chỉ import, không sửa).
- **Will verify:** `npm run typecheck`, `npm run lint`, `npm run build` (không env → ra `.next` như cũ), `npm run test:e2e` (offline vẫn xanh), `npm run test:e2e:real` hai lần liên tiếp xanh hoặc skip có lý do; kiểm thủ công CSDL gốc không bị mở ghi.
- **Deliberately skipped:** `npm test` (vitest) — không đụng `lib/`, `app/`, `worker/`; image check (cần hàng đợi AI), mùa (job quét nhiều collection, tốn request), huỷ job/429 giả (bộ offline đã phủ).

## Ngoài phạm vi
Chạy trong CI; sửa code app (trừ `distDir`); tinh chỉnh tốc độ request qua env; image check / season / mismatches trên dữ liệu thật; báo cáo so sánh với bản Python.

## Cách xác nhận xong cả plan
Đang chạy app thật ở cổng 3000 → `npm run test:e2e:real` → setup in "real run dir …, collections: a, b" → các spec xanh (hoặc skip ghi "lovepop.com 429/Cloudflare"); app cổng 3000 vẫn dùng được, `.next` không đổi `BUILD_ID`; thư mục tạm bị xoá; `npm run test:e2e` vẫn xanh.
