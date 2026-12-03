# Phase 01 — Hạ tầng chạy thật

Priority P2 · Status done · Effort 4h · Phụ thuộc: không

## Context links
- `playwright.config.ts`, `tests/e2e/support/global-setup.ts`, `app-under-test-processes.ts` (`buildApp`, `startApp`), `run-info.ts`, `test-database.ts`, `read-models.ts`
- `lib/migrate/backup.ts` (`backupDatabase`, `integrityCheck`), `lib/db/worker-lock.ts`, `lib/db/paths.ts`, `scripts/start/start-plan.ts` (app thật chạy từ `.next`)
- `docs/dev-setup.md` mục E2E; `AGENTS.md` (Next 16 khác bản cũ: đọc `node_modules/next/dist/docs` về `distDir` trước khi sửa)

## Overview
Dựng khung chạy: config Playwright riêng, global setup chép CSDL thật an toàn, khởi động app + worker trên cổng trống với mạng thật, build vào thư mục riêng.

## Key insights (đã đọc code)
- CSDL thật 93 MB + WAL 39 MB, app người dùng có thể đang ghi. `VACUUM INTO` trên kết nối `readonly` cho snapshot nhất quán gồm cả WAL; `backupDatabase(sqlite, { dir, prefix, keep: 1 })` đã có sẵn integrity check → dùng lại, không tự chép file.
- Bản sao mang theo `meta.worker_lock` của worker thật (pid còn sống) → worker test sẽ ném `WorkerLockError`, và `startApp` (chờ `worker_lock`) bị lừa là sẵn sàng. PHẢI xoá dòng này trong bản sao.
- Bản sao mang theo job `queued`/`running` → worker test sẽ chạy chúng (có thể là catalog/season, hàng trăm request thật). PHẢI đánh `failed` + `error='cancelled'` trong bản sao.
- `buildApp` ghi vào `.next`; app thật (`Start PDP Audit.bat` → `next start`) đọc `.next` đang chạy → build đè sẽ làm hỏng app người dùng. Cần `distDir` theo env.
- `runInfo()` đòi `E2E_STUB_URL`/`E2E_CDN_URL` khác rỗng. Để dùng lại `test-database.ts`, `read-models.ts`, `job-panel.ts`, `listing-table.ts` mà KHÔNG sửa chúng: setup đặt hai biến này thành giá trị canh `disabled:real-e2e` (ghi chú rõ; không spec thật nào gọi `stub-control`).
- `assertRulesImported` đòi đúng 72 loại + 1 bộ seed: KHÔNG đúng với CSDL thật đã sửa. Thay bằng kiểm `rule_product_types` > 0.

## Requirements
- Chức năng: `npm run test:e2e:real` tự làm hết: chốt an toàn → snapshot → làm sạch → migrate (nếu cần) → build (bỏ qua với `E2E_SKIP_BUILD=1`) → start → export run info → teardown xoá thư mục tạm (giữ với `E2E_KEEP_RUN_DIR=1`).
- Phi chức năng: không mở file CSDL gốc ở chế độ ghi; không dùng cổng 3000; mỗi file code < 200 dòng.

## Architecture
```
real-global-setup.ts
  ├─ live-data-safety-guard.ts   tìm thư mục data thật, từ chối nếu run dir trùng/nằm trong nó, từ chối nếu live có job scan/catalog/season đang chạy hoặc 429 trong 15 phút gần nhất
  ├─ real-database-snapshot.ts   readonly open → backupDatabase → rename thành pdp-audit.db → làm sạch → đếm kiểm
  ├─ real-app-environment.ts     env: PDP_DATA_DIR/AI_QUEUE tạm, LOVEPOP_BASE_URL/CONSTRUCTOR_URL mặc định thật, PDP_IMAGE_HOSTS='', PDP_HOLIDAYS_OFFLINE=1, CF_* từ .env.local, PDP_NEXT_DIST_DIR, NODE_OPTIONS --import egress-allowlist-guard.mjs
  └─ buildApp / startApp         dùng lại từ tests/e2e/support/app-under-test-processes.ts
```

## Related code files
- Tạo: `playwright.real.config.ts`; `tests/e2e-real/support/real-global-setup.ts`, `live-data-safety-guard.ts`, `real-database-snapshot.ts`, `real-app-environment.ts`, `egress-allowlist-guard.mjs`, `real-run-paths.ts` (hằng số env + đường dẫn riêng: `E2E_REAL_*`).
- Sửa: `next.config.ts` (`distDir: process.env.PDP_NEXT_DIST_DIR?.trim() || '.next'`), `package.json` (`"test:e2e:real": "playwright test --config playwright.real.config.ts"`), `.gitignore` (`.next-e2e-real/`, `playwright-report-real/`, `test-results-real/`), `eslint.config.mjs` (ignore 3 thư mục đó), `tsconfig.json` (exclude `.next-e2e-real`).
- Không sửa: mọi file trong `tests/e2e/`.

## Implementation steps
1. Đọc `node_modules/next/dist/docs` phần `distDir` (Next 16). Sửa `next.config.ts`; xác nhận `npm run build` không env vẫn ra `.next/BUILD_ID`, và `PDP_NEXT_DIST_DIR=.next-e2e-real` ra thư mục riêng, `next start` cùng env đọc đúng thư mục đó.
2. `playwright.real.config.ts`: `testDir: 'tests/e2e-real'`, `globalSetup` mới, `workers: 1`, `fullyParallel: false`, `retries: 0`, `timeout: 180_000`, `outputDir: 'test-results-real'`, reporter html `playwright-report-real`, `use` giống config cũ (vi-VN, 1440×900, trace retain-on-failure). Ghi chú đầu file: opt-in, đi mạng thật.
3. `live-data-safety-guard.ts`: nguồn = `E2E_REAL_SOURCE_DB` hoặc `<PDP_DATA_DIR của .env.local hoặc ./data>/pdp-audit.db` (đọc `.env.local` bằng `util.parseEnv`, không nạp vào `process.env`). Từ chối khi: file không có; run dir không nằm dưới `os.tmpdir()`; run dir trùng/nằm trong thư mục data thật (so `fs.realpathSync`, không phân biệt hoa thường trên Windows); bản sao trỏ trùng file nguồn. Đọc readonly bảng `jobs` của nguồn: có `scan`/`catalog`/`season`/`members` đang `running` → dừng với lời rõ ("app thật đang quét, chạy lại sau"). Đọc `<data thật>/logs/rate_limits.log`: dòng 429 trong 15 phút → dừng.
4. `real-database-snapshot.ts`: `new Database(src, { readonly: true, fileMustExist: true, timeout: 10_000 })` → `backupDatabase(h, { dir: runDir/snapshot, prefix: 'e2e-real', keep: 1 })` → đóng → move vào `runDir/data/pdp-audit.db`. Mở bản sao (ghi): `DELETE FROM meta WHERE key='worker_lock'`; `UPDATE jobs SET status='failed', error='cancelled', finished_at=? WHERE status IN ('queued','running')`; ghi log số dòng. Chạy migration của app trên bản sao (`openDatabase(file)` mặc định migrate) để schema khớp code hiện tại.
5. `egress-allowlist-guard.mjs`: như `tests/e2e/support/egress-guard.mjs` nhưng cho phép loopback + `www.lovepop.com`, `lovepop.com`, `ac.cnstrc.com`, `cdn.shopify.com` (đọc thêm từ `E2E_REAL_ALLOWED_HOSTS`); host khác → từ chối + ghi `E2E_EGRESS_LOG`. Lưu ý DNS: kiểm theo hostname trước khi phân giải (giống guard cũ).
6. `real-app-environment.ts`: dựng env (xem Architecture). Đặt tường minh, không để `.env.local` của người dùng ghi đè: `PDP_DATA_DIR`, `PDP_AI_QUEUE_DIR`, `PDP_PORT` không dùng, `LOVEPOP_BASE_URL=https://www.lovepop.com`, `CONSTRUCTOR_URL=https://ac.cnstrc.com`, `CF_SECRET_HEADER_NAME/VALUE` = giá trị từ `.env.local` hoặc `''`. Không log giá trị CF.
7. `real-global-setup.ts` (mẫu theo `global-setup.ts`): `mkdtemp(os.tmpdir(), 'pdp-e2e-real-')` → guard → snapshot → env → `buildApp` (trừ khi `E2E_SKIP_BUILD=1`) → `startApp` → kiểm `rule_product_types` > 0 → đặt `E2E_BASE_URL`, `E2E_RUN_DIR`, `E2E_STUB_URL`/`E2E_CDN_URL`=`disabled:real-e2e` → trả teardown (stop app, xoá run dir, maxRetries Windows). Lỗi ở bước nào cũng dừng tiến trình đã mở và xoá run dir.
8. Chạy thử một spec rỗng (`00-smoke.spec.ts`: GET `/api/health` == 200) rồi xoá spec đó trước khi đóng phase.

## Todo
- [x] `distDir` theo env + kiểm build mặc định không đổi
- [x] `playwright.real.config.ts` + script npm
- [x] Chốt an toàn (đường dẫn, job đang chạy, 429 gần đây)
- [x] Snapshot readonly + làm sạch `worker_lock` / job chờ
- [x] Guard egress theo allowlist
- [x] Env app thật + global setup + teardown
- [x] `.gitignore`, eslint, tsconfig
- [x] Smoke chạy được khi app thật cổng 3000 đang mở

## Success criteria
- Smoke xanh khi app người dùng đang chạy; `.next/BUILD_ID` và mtime `data/pdp-audit.db` không đổi do lần chạy (WAL có thể đổi vì app người dùng, không phải vì test: kiểm bằng log mở readonly).
- Trỏ `E2E_REAL_SOURCE_DB` vào bản sao nằm trong run dir / đặt TMP vào `./data` → setup từ chối với lời rõ.
- `npm run test:e2e` offline vẫn xanh; `git diff tests/e2e` rỗng.

## Risk assessment
| Rủi ro | Khả năng / Ảnh hưởng | Đối phó |
|---|---|---|
| Build đè `.next` của app đang chạy | Cao nếu không làm / Cao | `PDP_NEXT_DIST_DIR=.next-e2e-real` (bước 1) |
| Worker test chạy job còn chờ từ bản sao → quét lớn | Trung bình / Cao | Làm sạch job ở bước 4, kiểm số dòng còn chờ = 0 |
| `worker_lock` copy làm worker test không lên | Cao / Trung bình | Xoá dòng trong bản sao |
| `VACUUM INTO` chậm / SQLITE_BUSY khi app ghi | Thấp / Thấp | timeout 10 s, readonly; lỗi thì dừng, không thử ghi |
| Next 16 đổi cách `distDir` | Thấp / Trung bình | Đọc docs trong `node_modules` trước (AGENTS.md) |

## Rollback
Thuần cộng thêm, trừ `next.config.ts` (1 dòng, mặc định như cũ): revert dòng đó + xoá file mới + script.

## Security
Bản sao chứa giá Odoo và dữ liệu nội bộ: chỉ trong `os.tmpdir()`, xoá khi xong; báo cáo/trace ở thư mục đã gitignore. CF secret không in ra log, không vào tên file; chỉ gửi qua https (đã được `assertSecretTransportSafe` bảo đảm).

## Next steps
Phase 02 dùng `real-run-paths.ts` và env của run.

## Ghi chú khi làm xong
- Worktree không có `data/`: đặt `E2E_REAL_SOURCE_DB` trỏ tới `data\pdp-audit.db` của app đang dùng (README của config có ghi).
- Smoke xanh (app cổng ngẫu nhiên, 91 MB bản sao, 72 loại sản phẩm, worker lock đã xoá); thư mục tạm bị xoá; CSDL gốc không đổi; `tests/e2e` không đổi; typecheck, lint, build mặc định (`.next`) đều xanh. Spec smoke đã xoá theo kế hoạch.
