---
phase: 9
title: "Image-check flow: ai-queue manifest, import, staleness, prompt version, Đúng/Sai, /check-images"
status: completed
priority: P2
effort: 10h
depends_on: [5, 6, 7]
parallel_group: E
test_policy: "red-first: làm xanh test port test_image_desc; 742/742 fingerprint khớp; import file sai bị từ chối cả file"
---

# Phase 09 — Image-check flow

## Trạng thái (01/12, nhóm E): completed — sign-off người dùng còn chờ
- Bằng chứng: tester `plans/reports/tester-261201-0900-group-e-phase-09.md` (401ab57); reviewer `plans/reports/reviewer-261201-0930-group-e-phase-09.md` (Ready, không critical/high). Controller gate ở HEAD 886ae6c: typecheck 0, lint 0, npm test 3736 pass / 21 skip, test:ported cùng, port-map 249/249, parity golden 1647 pass, build 0. Batch thật 3 sp chạy trọn; axe trang 0 serious/critical.
- **Chờ Vi ký:** phần migration/data (271 review, 742 image check, 24 bubble; fingerprint sau migrate).
- **Mở, chuyển sang phase 10:** reviewer medium 1–3 (cache ảnh theo vị trí `NN`; CDN chưa giới hạn host/kích thước; transaction import chưa immediate); deviation 11 và 13 cần chấp nhận; 742 bản ghi migrate có `prompt_version` NULL.
- Đối chiếu: plan ghi 8 test port image-check, reviewer đếm 9 test `test_image_desc` trong `test:ported`. Cần ghi lại con số đúng.

## Context Links
- Python: `audit/checks/image_desc.py` (select_products, build_batch, _manifest_entry, validate_results, import_results, content_fingerprint, is_stale), `audit/cli.py` (image-batch, image-status, image-import)
- Docs: `lovepop-pdp-audit/docs/{IMAGE_DESC_CHECK.md,IMAGE_CHECK_NOTES.md}`, `.claude/commands/check-images.md`
- Bản vẽ: "Luồng 2: kiểm tra ảnh bằng Claude Code", "6 check ảnh"
- Fixture: `image-fingerprints.jsonl`

## Overview
Port luồng chuẩn bị/nhập kết quả kiểm tra ảnh do Claude Code làm qua thư mục `ai-queue/`. Giữ nguyên định dạng manifest/results, prompt sub-agent, quy tắc chấm. Thêm (được phép): nút Chuẩn bị/Nhập trên web, phiên bản prompt, Đúng/Sai cho từng check AI.

## Key Insights
- `content_fingerprint` = `sha256(json.dumps({title, description_text, cover_text, inside_text, image_urls, configuration}, sort_keys=True, ensure_ascii=False))[:16]` — lệch 1 ký tự là 742 kết quả về PENDING (hàng triệu token).
- Manifest khoá theo **handle** (giữ định dạng); DB mới khoá SKU → map handle→SKU lúc import.
- Chọn sp: chưa check hoặc stale (mặc định), bỏ skip-config, sentiment/không sentiment, limit, dedupe sp trùng giữa collection + bubble (check 1 lần), chia part ~25 sp cho sub-agent.
- Ảnh: Shopify CDN `?width=600`, cách 0,25 s (CDN, không phải lovepop.com), cache theo `<handle>/w600/NN.ext`; file trùng byte → `same_as`.
- Validate: `results` list; handle biết và không trùng; đủ 6 check key, không thừa; status ∈ PASS/FAIL/MANUAL; non-PASS cần reason; `overall` khớp suy ra; observations chỉ 3 key; summary bắt buộc khi không PASS. Một lỗi → **từ chối cả file**, liệt kê mọi lỗi.
- Thêm `prompt_version` ở **top-level** manifest (additive; validator bỏ qua key top-level lạ) + lưu vào `image_checks.prompt_version`.
- Claude Code chỉ Read/Write trong `ai-queue/`; manifest không chứa Odoo ngoài config/mô tả public, không doanh thu.

## Requirements
- Job `image-prepare` (payload: phạm vi collection+bubble | danh sách SKU | filter hiện tại; `onlyChanged` mặc định true; `sentiment: only|exclude|all`; `limit`; `width` 600) → `ai-queue/<batch-id>/manifest.json` + `images/` + `results/`.
- Job `image-import` (đọc `results/*.json` hoặc file upload): validate Zod + rule ở trên, lưu `image_checks` theo SKU, fingerprint ưu tiên manifest rồi tính lại.
- Read model: image row PENDING khi chưa có / stale ("changed since the image check"); tiến độ còn lại theo collection + bubble (như `image-status`).
- Đúng/Sai: `POST /api/image-check/feedback {sku, checkKey, verdict, note?}` → `image_checks.feedback` kèm `prompt_version`; báo cáo tỉ lệ đúng theo prompt version.
- CLI: `image-status -c`, `image-batch -c [--limit --only-sentiment --no-sentiment --width]`, `image-import <path>`.
- `.claude/commands/check-images.md` cho app mới (cùng các bước, đổi lệnh sang `npm run cli -- …`, đường dẫn `ai-queue/`); `docs/image-check/{IMAGE_DESC_CHECK,IMAGE_CHECK_NOTES}.md` copy + chỉnh lệnh, **giữ nguyên** prompt sub-agent và quy tắc chấm.

## Architecture
```
Web "Chuẩn bị" ─► job image-prepare ─► lib/image-check/select → download (CDN 600px) → same_as → manifest.json
Claude Code /check-images ─► đọc manifest + ảnh ─► sub-agent mỗi part ─► ai-queue/<batch>/results/part-N.json
Web "Nhập kết quả" ─► job image-import ─► validate (cả file) ─► image_checks (sku, result, fingerprint, prompt_version)
scan (05) ─► fingerprint đổi ─► read model báo PENDING
UI product detail ─► Đúng/Sai ─► feedback
```

## Related Code Files
Tạo (owner 09): `lib/image-check/{fingerprint,select,download,manifest,results-schema,validate,import,status,feedback,prompt-version}.ts`, `worker/jobs/{image-prepare,image-import}.ts`, `app/api/image-check/{prepare,import,feedback,status}/route.ts`, `app/(pages)/image-check/**`, `components/features/image-check/**`, `scripts/cli/image-*.ts`, `.claude/commands/check-images.md`, `docs/image-check/**`.
Sửa (báo owner): `worker/handler-registry.ts` (đăng ký 2 job), `scripts/cli.ts` (đăng ký lệnh), khu Đúng/Sai trên product detail (slot do phase 08 chừa).

## Implementation Steps
1. `fingerprint.ts` + test 742/742 với `image-fingerprints.jsonl`.
2. Select + dedupe + sentiment filter; xanh test port image_desc phần select.
3. Download + cache + same_as (hash file sha256 như Python `_file_hash`); manifest đúng key/thứ tự Python + `prompt_version`.
4. Results Zod + validate toàn file; thông điệp lỗi giống Python; import + map handle→SKU.
5. Status/staleness read model + API.
6. Trang `/image-check`: phạm vi, chỉ sp thay đổi, sentiment, số lượng tối đa, "Chuẩn bị", hướng dẫn gõ `/check-images`, "Nhập kết quả", tiến độ theo collection + bubble. Chạy `search.py "multi step workflow wizard" --domain ux` trước khi dựng.
7. Đúng/Sai + báo cáo accuracy theo prompt version.
8. Command + docs cho Claude Code; chạy thử 1 batch nhỏ (≤5 sp) end-to-end.

## Todo List
- [x] Fingerprint 742/742 (python-db-fingerprints 742/742; migrate golden: 742 fresh, 0 mismatch)
- [x] Select + dedupe + sentiment + parts (manifest khớp fixture Python byte-level; select khớp golden 2 collection × 5 bộ lọc)
- [x] Download 600px + same_as + manifest (+prompt_version) (manifest khớp Python; lỗi cache theo `NN` còn mở ở phase 10)
- [x] Validate cả file + import (PK handle, không map SKU; file lỗi → 0 dòng, liệt kê đủ lỗi)
- [x] Staleness → PENDING (image-import-and-status pass)
- [x] Trang Kiểm tra ảnh + API (guard matrix 20/20; trang 200 trên DB migrate; axe 0 serious/critical)
- [x] Đúng/Sai + accuracy (feedback-accuracy, image-check-routes pass; hiển thị nhóm `prompt_version` NULL đã chấp nhận)
- [x] /check-images command + docs, chạy thử 1 batch (batch 3 sp chạy trọn; controller báo, chưa có file bằng chứng riêng)

## Success Criteria
- 742/742 fingerprint TS = giá trị lưu; sau migrate, 0 kết quả ảnh bị PENDING oan.
- Manifest mới diff với manifest Python cùng input: chỉ khác `created_at`, đường dẫn tuyệt đối, `prompt_version`.
- File results có 1 lỗi → 0 dòng được lưu, liệt kê đủ lỗi.
- Test port `test_image_desc` xanh; 1 batch thật chạy trọn qua `/check-images` của app mới.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Fingerprint lệch → tốn token chấm lại | Thấp | Rất cao | Gate test 742/742 trước khi migrate image_checks |
| Prompt bị "cải tiến" vô tình | TB | Cao | Copy nguyên văn; diff với bản Python trong review |
| Claude Code ghi ngoài ai-queue | Thấp | TB | Command chỉ dẫn đường dẫn tương đối `ai-queue/`; import chỉ đọc từ đó |

## Security Considerations
`ai-queue/` gitignored; không chứa Odoo ngoài config/mô tả public, không doanh thu. Import kiểm path nằm trong `ai-queue/` (chống path traversal).

## Next Steps
Phase 10 E2E prepare → import giả lập bằng file results hợp lệ.

## Follow-ups from group A review
Nguồn: reviewer-261130-2100 (đoạn "Plan follow-ups", phase-09 không nằm trong danh sách controller nhưng bị ảnh hưởng). Owner: implementer nhóm E. Done khi: không còn chỗ map handle→SKU và test 742/742 xanh.
- Bỏ "map handle→SKU lúc import" (các dòng 25 và 57). Manifest đã theo handle, DB cũng theo handle; `image_checks` PK handle.
- Feedback API: `{handle, checkKey, verdict, note?}` thay `{sku, ...}` (dòng 36).
- `image_checks.fingerprint` là cột mới: tính lại từ dữ liệu khi migrate, không copy.

## Follow-ups from group B review
Owner: implementer nhóm E. Done: test manifest và test `/api/rules` xanh.
- Manifest: `json.dumps indent=2`.
- `/api/rules` không nhận path do người dùng gửi.
- `remotePatterns` khớp pathname.

## Follow-ups from group D review (01/12)
Nguồn: tester-261201-0500 (8 failures `NotImplementedYet` trong `lib/image-check`, đúng kế hoạch), phần đã nêu của phase 05/08. Owner: implementer nhóm E (lib + worker + API); momorph-ui-implementer không sửa trang này ngoài slot đã chừa. Done chung: `npm run test:ported` xanh 8/8, không sửa assertion.
- **Trang `app/(pages)/image-check/**`:** dựng trang Kiểm tra ảnh (phạm vi, chỉ thay đổi, sentiment, Chuẩn bị, Nhập kết quả, tiến độ). Done: trang render trên DB đã migrate, 1 batch thật chạy trọn.
- **8 test port image-check** đang đỏ có chủ đích: xanh khi `lib/image-check` xong. Done: 8/8 xanh trong `vitest.required.ts`.
- **Manifest `json.dumps indent=2`:** đúng định dạng Python. Done: test diff manifest với Python cùng input chỉ khác `created_at`, đường dẫn tuyệt đối, `prompt_version`.
- **Tương thích `detail_deferred`:** `GET /api/products/[handle]` phải trả detail đầy đủ khi danh sách để trống (`DeferredCheckDetails` gọi endpoint này). Done: test route trả detail của image row.
- **`/check-images` command** (`.claude/commands/check-images.md`): đổi lệnh sang `npm run cli --`. Done: chạy thử 1 batch ≤5 sp từ đầu đến cuối.
- **`prompt_version`:** top-level manifest (additive) và cột `image_checks.prompt_version`. Done: manifest và DB cùng giá trị; validator bỏ qua key lạ ở top-level.
- **742 fingerprint khoá theo handle:** `image_checks` PK handle; fingerprint tính lại khi migrate, không copy. Done: 742/742 khớp, 0 PENDING oan sau migrate.
