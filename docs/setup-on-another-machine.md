# Chạy PDP Audit trên máy khác

Hướng dẫn cho người clone repo về máy mới (macOS, Linux hoặc Windows). Bản cho người dùng cuối nằm ở `README.md`.

Muốn dựng và chạy **production** (web + worker, đảm bảo rule seed có trước khi start), làm theo [production-runbook-for-ai-agents.md](production-runbook-for-ai-agents.md): viết sẵn cho AI agent, có các bước kiểm tra kỳ vọng.

## 1. Cần cài

- **Node.js 24** (`node -v` phải ra `v24.x`; repo có `.nvmrc`, dùng `nvm use`).
- **git**. `openssl` có trong PATH nếu định chạy E2E.
- Không cần Python.

## 2. Lấy code và cài

```bash
git clone https://github.com/dangxuanthangqt/pdp-audit.git
cd pdp-audit
npm ci
```

Nhánh `main` là bản mới nhất. Còn vài nhánh đang làm dở (`usability-phase-0x`), xem mục 6.

## 3. Cấu hình

```bash
cp .env.example .env.local
```

Mặc định chạy được ngay. Chỉ điền khi cần: `CF_SECRET_HEADER_NAME` / `CF_SECRET_HEADER_VALUE` (header Cloudflare do IT cấp, quét online mới cần), `PDP_PORT` nếu cổng 3000 bận.

## 4. Dữ liệu (không nằm trong git)

Thư mục `data/` (SQLite, upload, backup) bị `.gitignore` cố ý: đó là dữ liệu review thật. Máy mới bắt đầu với DB trống. Hai cách:

- **Giữ dữ liệu cũ**: trên máy cũ đóng app, copy cả thư mục `data/` (khoảng 600 KB, gồm `pdp-audit.db`) sang máy mới vào đúng `pdp-audit/data/`. Xoá `pdp-audit.db-wal` và `pdp-audit.db-shm` ở máy mới nếu có.
- **Bắt đầu mới**: không copy gì; app tự tạo DB và chạy migration khi khởi động. Muốn nhập kết quả từ công cụ Python cũ thì dùng `npm run db:migrate-python`.

Export Odoo (`.xlsx`) cũng không nằm trong git; upload lại ở trang **Nguồn dữ liệu**.

## 5. Chạy

```bash
npm run dev          # web, http://127.0.0.1:3000
npm run worker       # terminal thứ hai: worker chạy job nền (scan, refresh, ảnh)
```

Hoặc một lệnh cho cả hai (build production): `npm run build && npm run start:all`.

Kiểm tra nhanh máy mới ổn:

```bash
npm run typecheck
npm run lint
npm test             # bộ test bắt buộc, không cần dữ liệu ngoài
```

### E2E (tuỳ chọn)

`npm run test:e2e` cần bản sao DB Python "golden" (khoảng 392 MB, **không** nằm trong git vì quá lớn và là dữ liệu thật). Copy file `python-golden-copy.db` từ máy cũ (đường dẫn gốc: `Lovepop_audit/plans/261201-1558-evondevkit-ui-ux-redesign/dev-data/`), rồi:

```bash
E2E_PYTHON_DB=/đường/dẫn/python-golden-copy.db npm run test:e2e
```

Chỉ chạy một suite Playwright tại một thời điểm trong cùng một repo (chung cổng, chung `test-results/`). `npx playwright install chromium` nếu máy chưa có trình duyệt.

## 6. Plan và nhánh

- Tất cả plan nằm trong `plans/` (mỗi thư mục là một plan, đọc `plan.md` trước, rồi các `phase-NN-*.md`). Báo cáo review/test ở `plans/reports/`.
- Plan mới nhất: `plans/261202-2229-rule-editing-usability-for-non-tech/` (19 phase), chưa merge vào `main`. Công việc dở của plan này nằm ở các nhánh `usability-phase-01`, `-02` (cùng một commit: phase 01) và `-04` (phase 04). Nhánh `usability-phase-03` chưa có commit riêng. Phần chưa commit trên máy cũ (nhánh 04 đang có file sửa dở) **không** lên git.
- Plan trước đó `261202-0025-rule-import-and-editing` (phase 01 đến 09) đã merge vào `main`; phase 10 chưa làm.
- Ảnh chụp màn hình thiết kế (`plans/261201-1558-evondevkit-ui-ux-redesign/visuals/`, 2,4 GB) và DB golden không được đưa lên git.
- Làm song song nhiều phase: dùng `git worktree add ../pdp-audit-<tên> <nhánh>` (mỗi worktree một `npm ci`).
