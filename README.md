# PDP Audit

Checks the product pages (PDPs) on lovepop.com against the Odoo data, one collection at a time: price, product name,
description and images. It only reads the website; it never changes anything on the site, in Shopify or in Odoo.
It replaces the Python tool `lovepop-pdp-audit` and keeps its rules, results, reviews and Done marks.

The app runs on your own computer only (address `http://127.0.0.1:3000`); nobody else can open it.

*Tiếng Việt: xem [phần cho Vi](#hướng-dẫn-cho-vi-tiếng-việt) ở cuối trang.*

## One-time setup (Windows)

1. Install **Node.js 24 LTS** from https://nodejs.org (the "LTS" button; keep the default options).
2. Double-click **`setup.bat`** in this folder. It needs internet and takes a few minutes. It ends with "Setup done."

No other program is needed (no Python, no Visual Studio). Run `setup.bat` again after every update of the app.

## Daily use

Double-click **`Start PDP Audit.bat`**. The browser opens the app by itself (the first start after setup can take a
minute). Keep the black window open while you work; close it to stop the app. If you double-click it again while the
app is running, it just opens the browser.

The window shows what the app does (lines starting with `web` and `worker`). The **worker** runs the long jobs
(scans, catalog refresh, Odoo upload, image check) in the background; you can keep using the pages meanwhile.

- **Dashboard**: summary tiles, upcoming seasons, missing reference prices, every collection on the site.
- **Collections**: open a collection, scan or rescan it, review each check row (OK / Needs fix / Fixed, a note), tick
  rows for a bulk review, mark finished products **Done**, export to Excel.
- **Nguồn dữ liệu · Jobs**: upload the latest Odoo export (.xlsx) and follow the jobs.
- **Kiểm tra ảnh**: prepare an image batch, let Claude Code check it, import the results.
- **Cài đặt**: backup ("Sao lưu").

Only one tool should talk to lovepop.com at a time: when the Python tool is still in use, do not scan online in both.

## Backup and restore

- **Backup**: Settings > "Sao lưu", or `npm run db:backup` in a terminal in this folder. The copy lands in
  `data\backups\audit-<date>-<time>.db`; the newest 10 are kept. The app also makes a backup by itself before it changes
  the database structure. Copy the `data\backups` folder to another disk from time to time.
- **Restore**: close the app window. In `data\`, delete `pdp-audit.db-wal` and `pdp-audit.db-shm` if they exist, then
  copy the chosen backup over `data\pdp-audit.db`. Start the app again.

Your data (database, uploads, backups, exports) lives only in the `data` folder. Never delete it.

## Troubleshooting

| What you see | What to do |
|---|---|
| "Node.js is not installed" or "needs Node.js 24" | Install Node.js 24 LTS (see setup), then run `setup.bat` again |
| `setup.bat` stops with an error | Check the internet connection and run it again. Still failing: send the window text to the maintainer |
| "The web app did not answer within 60 s" or "address already in use" | Another program uses port 3000. Create a file `.env.local` in this folder with the line `PDP_PORT=3100` (any number from 1024) and start again |
| "Another worker is already running" | Usually a window of the app is still open: close it. If none is open (after a crash or a restart), run `npm run worker:unlock` in a terminal in this folder, then start again |
| The browser does not open | Open http://127.0.0.1:3000 yourself |
| A banner "lovepop.com đang chặn công cụ (HTTP 429)" | The site is blocking us for a while: scans fail. Wait and try later; never scan from the Python tool at the same time |
| "Database ... has an incompatible schema" | Do not delete anything. Keep the `data` folder and contact the maintainer |
| The page says "connection refused" | The app is not running: double-click `Start PDP Audit.bat` |

To open a terminal in this folder: in File Explorer, click the address bar, type `cmd`, press Enter.

## For developers

Setup, scripts, architecture notes and tests: `docs/dev-setup.md`. Cutover from the Python tool:
`docs/cutover-checklist.md`; daily comparison while both run: `docs/parallel-run-log.md`.

Setting up and running the whole app (web + worker, with the rules seed checked first) on a new machine, written for an
AI agent to follow step by step: `docs/production-runbook-for-ai-agents.md` (`CLAUDE.md` points to it).

---

## Hướng dẫn cho Vi (tiếng Việt)

App này kiểm tra trang sản phẩm trên lovepop.com so với dữ liệu Odoo (giá, tên, mô tả, ảnh), giống tool Python đang
dùng. App chỉ đọc website, không sửa gì trên web, Shopify hay Odoo. Review, Done và kết quả cũ từ tool Python được
chuyển sang hết.

**Cài một lần**

1. Cài **Node.js 24 LTS** từ https://nodejs.org (bấm nút "LTS", để nguyên các tùy chọn mặc định).
2. Bấm đúp **`setup.bat`** trong thư mục này. Cần mạng, mất vài phút, xong sẽ hiện "Setup done."

Mỗi lần cập nhật app thì chạy lại `setup.bat`.

**Dùng hằng ngày**

- Bấm đúp **`Start PDP Audit.bat`**. Trình duyệt tự mở app (lần đầu sau khi cài có thể mất khoảng một phút).
- Cửa sổ đen phải để mở trong lúc làm; đóng cửa sổ là tắt app. Bấm đúp lần nữa khi app đang chạy thì nó chỉ mở lại
  trình duyệt.
- Scan, làm mới catalog, upload Odoo, kiểm tra ảnh chạy nền (worker); trong lúc đó Vi vẫn dùng các trang khác bình thường.
- Trong thời gian chạy song song với tool Python: đừng scan online ở cả hai tool cùng lúc, lovepop.com sẽ chặn (429).

**Sao lưu và khôi phục**

- Sao lưu: vào **Cài đặt > Sao lưu**. Bản sao nằm trong `data\backups\`, giữ 10 bản mới nhất. Thỉnh thoảng chép thư
  mục `data\backups` sang ổ khác.
- Khôi phục: đóng app, trong `data\` xoá `pdp-audit.db-wal` và `pdp-audit.db-shm` (nếu có), chép bản sao lưu đè lên
  `data\pdp-audit.db`, rồi mở app lại.
- Toàn bộ dữ liệu nằm trong thư mục `data`. Đừng bao giờ xoá thư mục này.

**Khi gặp lỗi**

- Báo thiếu Node.js hoặc sai phiên bản: cài Node.js 24 LTS rồi chạy lại `setup.bat`.
- Báo "Another worker is already running": thường là còn một cửa sổ app đang mở, đóng nó đi. Nếu không có cửa sổ nào
  (sau khi máy treo hay khởi động lại), mở terminal trong thư mục này và gõ `npm run worker:unlock`, rồi mở app lại.
- Trình duyệt không tự mở: tự vào http://127.0.0.1:3000.
- Báo cổng 3000 đang bận: tạo file `.env.local` trong thư mục này, ghi một dòng `PDP_PORT=3100`, rồi mở app lại.
- Báo database "incompatible schema": đừng xoá gì, giữ nguyên thư mục `data` và báo người bảo trì.

Mở terminal trong thư mục: trong File Explorer bấm vào thanh địa chỉ, gõ `cmd`, Enter.

**Chuyển hẳn sang app mới**: làm theo `docs/cutover-checklist.md`. Tool Python giữ nguyên ít nhất 2 tuần để quay lại
nếu cần.
