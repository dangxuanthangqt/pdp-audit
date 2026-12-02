# Kiểm tra mức sẵn sàng triển khai — lovepop-pdp-audit

Ngày: 30/11/2026 · Folder: `lovepop-pdp-audit/` · Bổ sung cho `ba-261130-1649-lovepop-pdp-audit-business-analysis.md`

## Kết luận
- **Đủ** để tiếp quản, review, refactor, sửa rule, dựng Git/CI, chạy trên máy dev (không cần quyền gì thêm).
- **Chưa đủ** để chạy audit với dữ liệu thật mới nhất hoặc đổi nguồn dữ liệu: thiếu toàn bộ credential/quyền từ IT, và data đang cũ (catalog 17/11, Odoo 11/11).

## Đã có (kiểm tra thực tế)
| Hạng mục | Tình trạng |
|---|---|
| Source | `audit/` ~4.600 dòng Python, 12 lệnh CLI, web FastAPI + Jinja2 + vanilla JS |
| Test | **249 pass** trên Python 3.12 / macOS (venv riêng, cài từ `requirements.txt`). 4 test "fail" trong `.pytest_cache` là cache cũ |
| Spec | `CLAUDE.md`, `START_PROMPT.md`, `docs/` 8 file (PRICING, NAMING, DESCRIPTION, IMAGE_DESC_CHECK, IMAGE_CHECK_NOTES, SEASONS, UI_SPEC, PROGRESS) |
| Rule data | `data/rules/*.yaml` (giá lẻ, giá bundle, naming, description), `config/*.yaml` (Odoo mapping, seasons, alias, bubble, ngưỡng SKU) |
| Dữ liệu gốc | Odoo export 11/11 (19.199 sp), 3 xlsx rule gốc của Vi |
| DB thật | `data/audit.db` 97MB: 8.257 sp, 577 collection (132 on-site, 27 đã scan), 26.877 check result, 742 image check, 271 review, **0 sign-off** |
| Cache | 528MB ảnh, 63MB HTTP cache |
| Slash command | `.claude/commands/check-images.md` |

Phân bố kết quả check hiện tại: PASS 23.206 · SKIPPED 3.449 · MANUAL 173 · FAIL 30 · NO_REFERENCE 19.

## Thiếu / cần lưu ý
### Chặn (cần người ngoài cung cấp)
| # | Thiếu | Chặn việc gì |
|---|---|---|
| B1 | Cloudflare bypass (tên + giá trị secret header) | Scan online, Flash Sale, Personalize, bubble reader, refresh catalog |
| B2 | Snowflake service account read-only (hoặc Odoo API key) | Thay `OdooSource` bằng nguồn tự động |
| B3 | Shopify Admin token `read_products` + metafields (tuỳ chọn) | Bỏ scrape HTML |
| B4 | Quyết định hosting / SSO / số user | Phase team access |
| B5 | 6 câu hỏi nghiệp vụ còn mở của Vi | Hoàn thiện rule (không chặn code) |

### Phát hiện khi kiểm tra
| # | Vấn đề | Mức | Việc cần làm |
|---|---|---|---|
| F1 | `.gitignore` **không loại** `data/metrics/` (CSV doanh thu theo SKU, 3,8MB, dữ liệu kinh doanh nhạy cảm, feature đã bỏ) | 🔴 | Thêm vào `.gitignore` hoặc xoá **trước commit đầu tiên** |
| F2 | `data/logs/` rỗng — PDF nói `rate_limits.log` là bằng chứng gửi IT | 🟡 | Xin file log từ máy Vi nếu cần làm việc với IT |
| F3 | Chỉ chạy được trên Windows: `.bat`, `.venv` Windows, `check-access` gọi `powershell` | 🟡 | Mac/Linux dùng `python -m audit ...`; nếu chạy server/CI cần bỏ phụ thuộc PowerShell |
| F4 | Python 3.15 không bắt buộc — chạy ổn trên 3.12 | 🟢 | CI/server dùng 3.12/3.13 |
| F5 | 10 file > 200 dòng (`price.py` 710, `naming.py` 507, `data.py` 436, `cli.py` 430, `views.py` 428…) | 🟢 | Tách dần khi đụng tới, không cần làm ngay |
| F6 | Sign-off "Done" chưa được dùng lần nào (0 dòng) | 🟢 | Pilot cần thử tính năng reopen |
| F7 | Warning Starlette: TestClient với httpx deprecated | 🟢 | Theo dõi khi nâng version |
| F8 | Leftover feature revenue: bảng `sku_revenue_monthly`, cột `collections.published_at`, meta `metrics_*` | 🟢 | Dọn bằng migration |
| F9 | Số test trong PDF (248) lệch với thực tế (249) | 🟢 | Cập nhật doc |

### Cập nhật cho báo cáo BA trước
- R4 (SKU của sp nhiều variant): recon xác nhận **không có sp nhiều variant** → rủi ro thấp.
- R1 (ngưỡng 5000): cấu hình cố ý trong `config/settings.yaml` (`old_sku_max: 5000` dùng ≤, `wreath_new_min: 5000` dùng ≥). Ngưỡng old SKU được ghi là "xấp xỉ", SKU mới bán dưới giá → MANUAL. Chỉ còn câu hỏi nhỏ về đúng giá trị 5000.

## Việc làm được ngay (không phụ thuộc IT)
1. Sửa F1 → `git init` → push lên GitHub công ty → backup `audit.db` riêng
2. CI: GitHub Actions + pytest trên Python 3.12
3. Review code `audit/checks/*` với `docs/*_RULES.md`, review xử lý 429 trong `audit/fetch/http.py`
4. Chạy được trên cả Mac/Linux (script `.sh` hoặc Makefile, bỏ phụ thuộc PowerShell)
5. Dọn leftover revenue (F8)

## Câu hỏi chưa giải quyết
- "Triển khai" là tiếp quản tool hiện có hay build lại? Ai dùng, chạy ở đâu?
- Có nhận được credential B1–B3 không, ai là đầu mối, timeline?
- Ngân sách image check (519 sentiment sets còn lại, ~6–8M token)?
