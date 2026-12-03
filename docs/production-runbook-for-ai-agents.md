# Runbook chạy production trên máy mới (dành cho AI agent)

Đọc hết file này trước khi gõ lệnh. Mục tiêu: trên một máy trống, dựng và chạy **toàn bộ service** của PDP Audit, và **rule luôn có sẵn từ lần chạy đầu** (seed). Lệnh nào ghi "kỳ vọng" thì phải thấy đúng kết quả đó mới được đi tiếp.

Bản cho người dùng cuối: `README.md`. Bản cho dev (clone, test, E2E): `docs/setup-on-another-machine.md`, `docs/dev-setup.md`.

## 0. Bức tranh nhanh

| Thứ | Giá trị |
|---|---|
| Service | **2 tiến trình**: `web` (Next.js, `127.0.0.1:3000`) và `worker` (job nền: scan, refresh catalog, upload Odoo, kiểm ảnh). `npm run start:all` chạy và giám sát cả hai: một con chết thì con kia bị dừng |
| Lưu trữ | **Một file SQLite** `data/pdp-audit.db` (kèm upload, backup). Không có DB server, Redis, Docker hay Python |
| Rule | Nằm trong DB (bảng `rule_product_types`, `rule_shared`). DB trống thì tự điền từ `rules/rules-seed.json` (80 unit: 72 product type + 8 unit dùng chung) |
| Nhánh production | `main` |
| Máy | Windows, macOS, Linux đều được. Node **24.x** bắt buộc (`.nvmrc`, `engine-strict`) |

**Quy tắc cứng**

1. Thứ tự bắt buộc: lấy code → cấu hình → cài → **cổng seed (mục 4)** → build → start → kiểm tra. Không start service khi cổng seed chưa qua.
2. Không xoá hay ghi đè thư mục `data/` khi chưa biết trong đó có dữ liệu review thật hay không. Chỉ được xoá DB vừa tạo trên máy này, chưa ai dùng (mục 4, bảng lỗi).
3. Không commit `.env.local`, `*.db`, `*.xlsx`, `data/`. Không in giá trị `CF_SECRET_HEADER_*` ra log.
4. Không đổi host khỏi `127.0.0.1`: app không có đăng nhập. Muốn truy cập từ xa thì dùng SSH tunnel hoặc remote desktop.
5. Chỉ một worker trên một DB. Chỉ một công cụ scan lovepop.com tại một thời điểm (tool Python cũ đang chạy thì không scan online ở đây, site sẽ chặn HTTP 429).
6. Chạy production **không cần** `npm test` hay `npm run test:e2e`. E2E cần DB golden ~392 MB không nằm trong git.

## 1. Cần cài

- Node.js 24 LTS: `node -v` phải ra `v24.x`. Sai phiên bản thì dừng, cài đúng rồi làm lại.
- git, và internet: `npm ci` tải thư viện, `npm run build` tải font.
- Không cần compiler: `.npmrc` đặt `ignore-scripts=true`, `better-sqlite3` dùng binary dựng sẵn.

## 2. Lấy code và cài

**Windows: clone vào đường dẫn ngắn** (ví dụ `C:\pdp-audit`, không đặt trong thư mục lồng sâu). Repo có file fixture tên rất dài, nên ở đường dẫn sâu `git clone` báo `Filename too long`. Nếu đã gặp: xoá bản clone hỏng, chạy `git config --global core.longpaths true` (cách này chưa được thử trực tiếp; cách chắc chắn là clone vào đường dẫn ngắn), rồi clone lại. Chỉ truyền `-c core.longpaths=true` lúc clone thì chưa đủ: clone qua được nhưng các lệnh `git` sau đó vẫn không đọc được 8 file đó, `git status` báo chúng bị sửa. Đó chỉ là fixture test, không ảnh hưởng chạy production.

```bash
git clone https://github.com/dangxuanthangqt/pdp-audit.git
cd pdp-audit            # mọi lệnh sau chạy trong thư mục này
git checkout main
npm ci
```

Kiểm tra file seed có mặt và không bị hỏng (`.gitattributes` ép LF cho `rules/**`):

```bash
git status --short rules        # kỳ vọng: không in gì
node -e "const s=require('./rules/rules-seed.json'); console.log(s.format, s.scope, s.units.length)"
# kỳ vọng: pdp-audit-rules full 80
```

`rules/rules-seed.json` mà thiếu hoặc khác thì dừng và `git checkout -- rules/rules-seed.json`; không tự sửa tay.

## 3. Cấu hình

```bash
cp .env.example .env.local      # Windows: copy .env.example .env.local
```

Mặc định chạy được ngay, không biến nào bắt buộc. Chỉ điền khi cần:

| Biến | Khi nào |
|---|---|
| `PDP_PORT` | Cổng 3000 đã bận (số từ 1024 đến 65535, sai thì launcher từ chối chạy) |
| `PDP_NO_BROWSER=1` | Máy không có giao diện: không cố mở trình duyệt |
| `CF_SECRET_HEADER_NAME`, `CF_SECRET_HEADER_VALUE` | Chỉ khi scan online lovepop.com. Header do IT cấp, xin người dùng, không tự bịa |
| `PDP_DATA_DIR` | Muốn đặt `data/` chỗ khác. **Dùng nhất quán cho mọi lệnh** ở các mục sau, kể cả khi service chạy bằng trình quản lý tiến trình |
| `PDP_TIMEZONE` | Đừng đổi khi DB đã có dữ liệu (timestamp lưu theo giờ máy, dạng naive) |

Dữ liệu ngoài git, người dùng phải tự đưa: bản backup DB (nếu có) và file Odoo export `.xlsx` (upload ở trang **Nguồn dữ liệu**, không cần cho việc dựng service).

## 4. Cổng seed: bắt buộc trước khi start

Vì sao vẫn có cổng riêng: `npm run start:all` tự chạy `db:migrate --require-rules` trước khi mở web và worker, nên nó **không bao giờ start trên DB không có rule**: seed hỏng thì nó in `The database is not ready ... nothing was started` và thoát mã 1. Cổng này là cùng bước đó chạy riêng, để thấy lỗi sớm (trước cả `build`, vốn mất 1-2 phút) và có thêm `rules:export` kiểm rule đọc ra được. Nếu bỏ qua cổng mà chạy thẳng `start:all`, kết quả an toàn như nhau. Bản `start:all` cũ hơn (trước commit này) thì **không** làm vậy: chỉ mở DB và áp migration, để worker và web seed lười; seed hỏng bị ghi một lần vào `meta.rules_import_error`, không thử lại đến khi có build mới, còn app vẫn lên và mọi chức năng kiểm tra dừng với `RULES_EMPTY`. Với bản cũ cổng này là bắt buộc.

### 4.1. Chọn kịch bản dữ liệu

- **Có backup từ máy cũ** (nên dùng: có cả rule đã sửa và lịch sử review). Trước khi chạy gì, chép backup vào `data/pdp-audit.db`:
  tạo thư mục `data/` nếu chưa có, xoá `data/pdp-audit.db-wal` và `data/pdp-audit.db-shm` nếu có, rồi chép file backup (`audit-<ngày>-<giờ>.db`) đè lên `data/pdp-audit.db`. Trên máy cũ phải tạo backup bằng `npm run db:backup` hoặc nút **Cài đặt > Sao lưu**, không chép file đang mở (thiếu phần WAL).
  DB đã có rule thì seed **không bao giờ ghi đè** (kết quả `current`).
- **Không có backup**: bỏ qua bước chép, để `data/` trống. Seed sẽ điền rule mặc định; review và Done làm lại từ đầu.

### 4.2. Chạy migration và seed

```bash
npm run db:migrate
```

Kỳ vọng, **đúng một** trong hai dòng `Rules:`:

```
Rules: empty database filled from rules/rules-seed.json (80 change(s), rules version 1).   # DB mới
Rules: kept as stored in the database.                                                      # DB đã có rule (chạy lại, hoặc đã restore backup)
```

Dòng `Rules: not brought up to date (...)` hoặc exit code khác 0 là **thất bại**: dừng, xử lý theo bảng lỗi bên dưới, chưa được start. (Lệnh này không báo exit khác 0 khi seed hỏng; phải đọc dòng `Rules:`.)

### 4.3. Xác minh rule thật sự đọc được

```bash
npm run rules:export -- --out data/rules-check.json
```

Kỳ vọng: exit 0 và dòng `Rules written: ... (rules version N)`. Exit 1 nghĩa là DB không có rule hoặc rule có lỗi chặn (in kèm lý do). Cổng này kiểm cả việc đọc ra, không chỉ đếm dòng.

Với DB mới seed, kết quả phải có 80 unit, giống hệt seed:

```bash
node -e "const f=require('fs'),a=require('./rules/rules-seed.json'),b=JSON.parse(f.readFileSync('data/rules-check.json'));console.log(a.units.length,b.units.length,JSON.stringify(a.units)===JSON.stringify(b.units))"
# kỳ vọng DB mới: 80 80 true   (DB restore từ backup có thể khác: rule đã được sửa, chỉ cần exit 0 ở bước trên)
```

Cổng qua khi: `db:migrate` ra một trong hai dòng kỳ vọng **và** `rules:export` exit 0. Đường dẫn `--out` tính từ gốc repo, không theo `PDP_DATA_DIR`; file nằm trong `data/` của repo, bị git bỏ qua, xoá hay giữ đều được.

### 4.4. Khi cổng không qua

| Triệu chứng | Nguyên nhân thường gặp | Xử lý |
|---|---|---|
| `Rules: not brought up to date (failed)` / `RULES_EMPTY` | `rules/rules-seed.json` thiếu, hỏng, hoặc bị đổi dòng kết thúc | `git checkout -- rules/rules-seed.json`, chạy lại `npm run db:migrate`. Sửa file làm đổi fingerprint nên lần sau được thử lại |
| Vẫn `failed` dù seed nguyên vẹn | Lỗi nội dung thật (kèm dòng `technical` trong log) | Đọc `technical`. Máy mới, DB chưa ai dùng: xoá `data/pdp-audit.db*` rồi chạy lại. Có dữ liệu: restore backup mới nhất. Không tự sửa seed |
| `RULE_SCHEMA_TOO_NEW` | DB (hoặc backup) do bản app **mới hơn** ghi | `git pull` / checkout đúng commit mới hơn, `npm ci`, chạy lại. Không hạ cấp DB |
| `blocked` / `RULES_STALE` | Rule trong DB không nâng được lên schema của bản này | Không ghi đè. Đọc dòng `technical`, restore backup do đúng bản này tạo, hoặc báo người bảo trì |
| `SQLITE_BUSY` / `EBUSY` / lock | Có tiến trình khác đang mở DB | Tắt app đang chạy rồi thử lại. Lỗi tạm này không bị ghi lại |
| `Database ... has an incompatible schema` | DB không khớp migration | Không xoá gì, giữ nguyên `data/`, báo người bảo trì |

## 5. Build và start

```bash
npm run build                          # 1-2 phút, cần internet (font)
npm run start:all -- --no-browser      # seed rule nếu DB trống, rồi chạy web + worker, giữ cửa sổ này mở
```

Lưu ý quan trọng:

- `start:all` **chỉ build khi chưa có** `.next/BUILD_ID`. Sau mỗi `git pull` hoặc đổi nhánh phải tự build lại (`npm run build`, hoặc thêm `-- --build`), nếu không app chạy bản build cũ.
- Trình tự mỗi lần cập nhật: `git pull && npm ci && npm run db:migrate && (kiểm mục 4.2 và 4.3) && npm run build`, rồi mới start lại. Trên Windows `setup.bat` làm đúng chuỗi `npm ci`, `db:migrate`, `build` này (đã gồm seed); sau đó vẫn nhìn dòng `Rules:` và chạy `rules:export`.
- Chạy không người trông: dùng trình quản lý tiến trình (systemd, pm2, NSSM, Task Scheduler...) chạy `node --import tsx scripts/start.ts --no-browser` với thư mục làm việc là gốc repo, cùng `.env.local`. Không tự viết lại logic hai tiến trình; để `start.ts` quản lý. Phần trình quản lý tiến trình chưa được thử trong lần kiểm này.
- Dừng: Ctrl+C trong cửa sổ đó (hoặc dừng tiến trình `start.ts`). Launcher tự dừng worker một cách êm.

## 6. Kiểm tra sau khi start

```bash
curl -s http://127.0.0.1:3000/api/health
# kỳ vọng: {"ok":true,"db":{"journalMode":"wal"},"jobs":{"queued":0,"running":0}}
```

(Đổi 3000 nếu có `PDP_PORT`.) Trong log của `start:all`, kỳ vọng thấy `Database ready (migrations applied): ...` rồi một dòng `Rules: ...` (như mục 4.2) **trước tiên**; sau đó cả bốn dòng `web   | ✓ Ready`, `worker| ... starting, database ...`, `worker| ... rules present in the database` và `start | PDP Audit is ready at http://127.0.0.1:<cổng>`. Bốn dòng sau xen kẽ nhau, thứ tự giữa chúng không cố định: chỉ cần đủ cả bốn. Nếu thấy `Another worker is already running`: một cửa sổ khác còn mở; nếu chắc chắn không còn, chạy `npm run worker:unlock` (thêm `-- --force` chỉ khi chắc chắn). Launcher thấy app đang chạy sẵn trên cổng đó thì không chạy lần hai, chỉ báo `already running`.

Nếu `/api/health` không `ok` trong 60 giây: đọc log `web`, kiểm tra cổng bận (đặt `PDP_PORT`), kiểm tra `data/` có ghi được không.

## 7. Vận hành

- **Backup**: `npm run db:backup` (ra `data/backups/audit-<ngày>-<giờ>.db`, giữ 10 bản mới nhất; chỉnh bằng `PDP_BACKUP_KEEP`). Chép `data/backups` sang ổ khác định kỳ.
- **Restore**: tắt app, xoá `data/pdp-audit.db-wal` và `data/pdp-audit.db-shm`, chép backup đè `data/pdp-audit.db`, rồi **chạy lại mục 4.2 và 4.3** trước khi start.
- **Sửa rule**: làm qua màn hình rule của app (có lịch sử, có undo). Không sửa `rules/rules-seed.json` để "đổi rule đang chạy": seed chỉ dùng cho DB trống. Chỉ tạo lại seed khi có chủ đích: `npm run rules:export -- --out rules/rules-seed.json --exported-at <giờ cố định>` trên DB đang giữ đúng rule muốn dùng, rồi bump `IMPORTER_VERSION` nếu cách đọc seed đổi (xem `docs/dev-setup.md`, mục "Rules: database, seed and checks").
- **Lỗi hay gặp**: bảng đầy đủ nằm ở `README.md`, mục Troubleshooting.

## 8. Đã kiểm chứng gì (2026-12-03)

Máy Windows 11, Node v24.23.0, thư mục làm việc ở nhánh `usability-phase-06` (commit `9806001`, nhánh này đi trước `main` đúng một commit). Dùng `PDP_DATA_DIR` tạm nên không đụng `data/` thật.

| Việc | Kết quả |
|---|---|
| `npm run db:migrate` trên thư mục dữ liệu trống | `Rules: empty database filled from rules/rules-seed.json (80 change(s), rules version 1).` Trong DB: 72 `rule_product_types`, 8 `rule_shared`, 1 change set `source=seed`, `actor=app-startup`, 80 `rule_changes` |
| `db:migrate` lần hai | `Rules: kept as stored in the database.` (không ghi đè) |
| `rules:export` trên DB mới seed | exit 0, 80 unit, giống hệt `rules/rules-seed.json` |
| `rules:export` trên DB đã migrate nhưng **chưa seed** | exit 1, `there are no rules in the database` (cổng bắt được lỗi) |
| `node --import tsx scripts/start.ts` với `PDP_PORT=3199`, `PDP_NO_BROWSER=1` (bản `start.ts` cũ) | `/api/health` ok sau khoảng 8 giây; worker log `rules present in the database`; tắt web thì launcher dừng worker êm |

Sau khi `start.ts` tự chạy `db:migrate --require-rules` (cùng ngày, nhánh `fix/start-seeds-rules`):

| Việc | Kết quả |
|---|---|
| `db:migrate --require-rules` với seed hỏng | exit 1, `Rules: not brought up to date (failed)`, DB không có rule. `db:migrate` thường với cùng seed hỏng vẫn exit 0 (`setup.bat` giữ nguyên hành vi) |
| `start.ts` với seed hỏng, DB mới | `The database is not ready (exit code 1): nothing was started`, exit 1, không tiến trình nào được mở |
| `start.ts` với seed tốt, DB mới | dòng `Rules: empty database filled ...` hiện **trước** khi worker và web được spawn; worker chỉ còn báo `rules present in the database` |

Chạy cả runbook trên bản clone sạch (cùng ngày, `main` ở `fa33ff4`, Windows 11, Node v24.23.0, clone vào đường dẫn ngắn, `data/` chưa tồn tại, `PDP_PORT=3197`):

| Việc | Kết quả |
|---|---|
| `git status --short rules`, đọc seed | không in gì; `pdp-audit-rules full 80` |
| `npm ci` | 642 gói, khoảng 2 phút, exit 0 |
| `db:migrate` | `Rules: empty database filled from rules/rules-seed.json (80 change(s), rules version 1).` |
| `rules:export` rồi so với seed | exit 0; `80 80 true` |
| `npm run build` | exit 0, khoảng 35 giây |
| `npm run start:all -- --no-browser` | `/api/health` ok sau khoảng 2 giây; `/`, `/rules`, `/rules/catalog`, `/collections`, `/sources` đều trả 200; worker báo `rules present in the database`; tắt web thì worker dừng êm |
| Clone vào đường dẫn sâu (thư mục lồng sâu) | `Filename too long` (xem mục 2) |

**Chưa kiểm chứng**: test `db:migrate --require-rules` với seed hỏng trong `rules-at-process-start.test.ts` (cần symlink, Windows máy này không cho: chỉ chạy được trên CI hoặc máy bật Developer Mode; hành vi đã kiểm tay như bảng trên), macOS và Linux, chạy qua trình quản lý tiến trình, scan online thật (cần header Cloudflare).
