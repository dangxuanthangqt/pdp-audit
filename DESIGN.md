# Thiết kế giao diện

Skill evon:ui-ux đọc file này trước khi dựng. Sửa tay được; file trái với code thì code thắng.

## Sản phẩm
- Sản phẩm: PDP Audit, công cụ nội bộ soát trang sản phẩm (PDP) lovepop.com theo bộ quy tắc
- Người dùng: Vi (người soát, ký Done) và lập trình viên; một người dùng, chạy cục bộ, không đăng nhập
- Việc chính: xem lỗi theo collection, review từng sản phẩm, ký Done, chạy job quét / kiểm ảnh / nạp Odoo
- Nền tảng: máy tính là chính, ít khi dùng điện thoại
- Dữ liệu: bảng dài (hàng nghìn dòng), nhiều trạng thái kiểm tra, ngồi soát cả ngày

## Giao diện
- Bộ mặt: **Mint sương** (người dùng chốt, ngoài mười bộ của skill): nền trang mint rất nhạt `#f1faf6` có vệt sáng `#dff5ea` loang ở góc; sidebar là card trắng nổi bo 24px; card trắng bo 20px, bóng mềm, không viền; nút bo tròn hẳn; font Inter
- Màu mint sương: nền chọn/rê `#e3f6ec`, mục menu đang chọn `#d4f1e3` chữ `#14532d`, đường kẻ `#dcefe5`, ô icon nhạt `#c9eedb`, khối chính gradient `#d9f5e7` → `#cdeee9`; chữ chính `#10231a`, chữ phụ `#52645b`, tiêu đề xanh rừng `#14532d`
- Màu nhấn: Xanh lá `#15803d` (người dùng chốt), token `--color-primary` ở `styles/tokens.css`. Nút chính gradient `#15803d` → `#0f766e` (`--accent-to`); link, viền focus dùng trung tính để không lẫn với PASS
- Ô icon, trạng thái, bản đồ nhiệt: tông pastel; đỏ chỉ cho Lỗi và nút xoá, cam cho Cần sửa / Kiểm thủ công
- Nền tối: không, chỉ chế độ sáng

## Người dùng dặn
- Dựng lại hoàn toàn theo gu skill, không giữ gì của theme cũ: không màu lovepop trong giao diện, không font cũ
- Logo: dấu hộp-trái-tim chính thức của Lovepop (lấy từ lovepop.com), **giữ đỏ gốc, không tô lại**; sidebar = dấu tim + chữ "PDP Audit"; favicon `app/icon.png`, dấu cho sidebar `public/brand/lovepop-mark.png`. Đỏ của logo là ngoại lệ duy nhất; trong giao diện đỏ vẫn chỉ cho Lỗi và nút xoá
- Giữ tên "PDP Audit"
- Chỉ chế độ sáng: không dark mode, không nút đổi theme
- Trạng thái kiểm tra (PASS, FAIL, MANUAL…) luôn icon + nhãn; FAIL dùng token `--status-fail-*` riêng, không trùng màu nút nguy hiểm
- Tiếng Việt có dấu cho nhãn giao diện; chữ quy tắc và lý do giữ tiếng Anh vì là dữ liệu
- Nghiệp vụ giữ 1:1: không đổi handler, loader, API, câu chữ; không viết chữ mới
- Hợp đồng hành vi component (DataTable, FilterBar, Toast…) ở `docs/design-system.md`, đổi dáng không đổi hành vi
- Cỡ chỗ bấm: từ 768px nút và ô nhập cao 40px, nút nhỏ 32px (theo skill); dưới 768px giữ 44px. Vẫn trên chuẩn WCAG 2.2 AA (24px)
- Thanh cuộn: 8px, luôn thấy (mờ khi đứng yên, đậm khi rê), không ẩn hẳn như mặc định của skill, vì Vi dùng chuột trên Windows và bảng dài
- Trang `/design-system` là trang tạm để duyệt, không giao cho Vi, không vào menu
- Dashboard `/` theo hướng B (đè F23, F22): khối hiện dần, số đếm lên, thanh trạng thái và thanh mọc ra, bản đồ nhiệt collection theo tỉ lệ lỗi, rê vào card/ô thì nhấc, chấm job nhịp + thanh tiến độ ánh chạy. Chỉ dashboard; màn khác theo luật thường. Tắt hết khi `prefers-reduced-motion`. Chỉ CSS + JS thuần, không thêm thư viện; mọi nguồn tham khảo phải miễn phí (MIT)
- Mẫu đã duyệt (bố cục, màu, chuyển động): `plans/261201-1558-evondevkit-ui-ux-redesign/visuals/mint-dashboard-suggestion.html`, tab **Mint sương**. Thay cho mẫu "khung xanh" và B+ trước đó
- Đầu trang có thanh "Mở collection" dạng ô tìm kiếm bo tròn (thay ô nhập trong dashboard)

## Màn đã dựng
- Khung app (phase 02): sidebar card trắng nổi bo 24px, rộng 248px, dính cách mép 20px; đầu sidebar dấu tim Lovepop (`next/image` `unoptimized`, vì bộ chặn Host làm `/_next/image` trả 403) + "PDP Audit" xanh rừng; mục đang chọn nền `secondary` chữ 600, không vạch trái. Thanh trên có ô "Mở collection" dạng viên thuốc (viền `border-control` để đạt tương phản). Dưới `lg` menu là panel trượt từ trái dưới thanh trên, lớp phủ `scrim/15`. Cột nội dung tối đa 1600px. Drawer trượt ngang 500ms vào / 350ms ra; toast trượt cả chiều cao 300ms, dưới `sm` nằm đỉnh giữa. Banner: chỉ icon + tiêu đề mang màu
- Component dùng chung (phase 03): bảng là card trắng không viền, hàng tiêu đề trắng đặc dính đầu chữ phụ; dòng rê `item-hover`, dòng chọn `secondary`, ô ghim đổi nền theo dòng; bảng rỗng giữ hàng tiêu đề + một dòng chữ mờ. Badge trạng thái theo M7 (chữ 500, viền mảnh); "Đã sửa" và job "Đang chạy" tông xám (cam chỉ cho Cần sửa / Kiểm thủ công). ConfirmDialog và ảnh phóng to dùng khung hộp đã duyệt (`dialog-classes.ts`), ảnh có khung chờ tới khi tải xong. Panel, ô số liệu là card trắng bóng mềm, màu trạng thái dồn vào ô icon pastel. Nút bị khoá / đang xử lý không đổi màu khi rê
- Dashboard `/` (phase 04, hướng B): Tuổi dữ liệu → dải job (chỉ khi có job running) → "Số liệu tổng" [Sức khoẻ catalog (gradient mint, số lớn, thanh 4 nhóm không chồng nhau, vòng % không cần xử lý) + 4 ô review/Done; bản đồ nhiệt "Collection nhiều lỗi nhất" (token `--heat-1..4`) + "Việc cần làm"] → Done bị mở lại → Ưu tiên mùa → Thiếu giá tham chiếu. Chuyển động: khối hiện dần lệch 70ms, số đếm lên 900ms (chữ số `aria-hidden`, giá trị cuối `sr-only`), thanh mọc, ô nhiệt hiện lần lượt; chỉ khối bấm được nhấc 2px khi rê; tắt hết khi `prefers-reduced-motion`. Sản phẩm Done tính vào "không cần xử lý"
- Collections, collection, sản phẩm (phase 05): `/collections` cột tên ghim, số có dấu ngăn nghìn, "Lần quét cuối" sau "Sản phẩm". Trang collection: hàng công cụ ngay trên bảng (đếm · Thu gọn · Done mọi sản phẩm PASS), bảng listing 956px vừa khung 1280 (trừ thanh cuộn 8px), hàng sản phẩm nền `surface-hover`, 5 ảnh nhỏ một hàng, nút/link trong dòng rê `foreground/8` (I10), "Chi tiết"/"Mô tả" có mũi tên xoay, phân trang cuối bảng căn phải; trang mùa vụ dùng chung listing. Trang sản phẩm: Done → Các check → Đúng/Sai ảnh → Ảnh → Site/Odoo → Lịch sử; "Quy tắc sai" giữ cột riêng (trang /rules trỏ tới cột này) nên "Các check" cuộn ngang ít ở 1280, cột Check ghim; giá trị dài cuộn trong ô, chỉ nhận Tab khi tràn
- Mùa vụ (phase 06): bảng dịp (`/season` và panel trên dashboard) không có bề rộng tối thiểu, tiêu đề theo `DataTable`, tên dịp dài cắt "…" (đủ ở `title`), mũi tên xoay thay tam giác, cột Odoo căn phải có dấu ngăn nghìn; card hẹp hơn khoảng 896px (`@max-4xl`) thì thành dòng hai tầng, nhãn cột lặp lại `aria-hidden`, bảng vẫn giữ ngữ nghĩa. `/season/[slug]`: cột Collection ghim, handle và từ khoá thành dòng muted dưới tên, tiêu đề phần B cỡ tiêu đề Panel, link "‹ Tất cả các dịp" giữ gạch chân vì nằm trong đoạn văn
- Sản phẩm lệch nguồn `/mismatches` (phase 07): hàng lọc nhóm là tab `boxed` một hàng (chọn = `bg-tab-selected`, không viền), thiếu chỗ thì cuộn ngang có mép mờ phải; bảng phẳng trong Panel (`rounded-none shadow-none`), cột tên ghim rộng `min(17.5rem,40vw)` có vạch mép bằng CSS (tắt từ `2xl`), tên `font-medium hover:underline`, handle muted, link Collection vùng bấm 24px; số có dấu ngăn nghìn. Ở 375 tên dài xuống 2–3 dòng trong cột ghim, chờ DataTable có dòng hai tầng dưới `sm`
- Kiểm tra ảnh `/image-check` (phase 08): ba bước giữ thứ tự và chữ; trạng thái bước là viên nhãn có icon trong h2 (xong = tông đạt có dấu tick, chưa = trung tính); ô tick dùng `Checkbox` + label; ô lệnh `/check-images` gộp với nút Sao chép; số liệu là dãy không khung ngăn vạch mảnh (2 cột, 4 cột từ `sm`); bảng tiến độ và độ chính xác: tiêu đề kiểu `DETAIL_TH`, cột đầu ghim, mép phải mờ chỉ khi còn cột khuất (`scroll-fade-region.tsx`), số căn phải có dấu ngăn nghìn; "Nhập thất bại" là `Banner` lỗi. Đúng/Sai (cả trang sản phẩm) là cặp nút liền trong một rãnh, nút chọn nền `secondary`, không gradient
- Nguồn dữ liệu `/sources` và Cài đặt `/settings` (phase 09): bảng Lịch sử job và Log 429 trong `ScrollFadeRegion` (mép mờ khi còn cột khuất), cột `#` ghim, tiêu đề `TABLE_TH`, ngày không ngắt dòng, số có dấu ngăn nghìn; khối "Đang chạy" dáng Panel; badge job pill `font-medium` viền mảnh, `running` xám như JobProgress; ô "Offline" dùng `Checkbox`; câu lỗi ngay dưới ô, màu `--error-strong`; ba nút làm mới một cột, ba cột đều từ `xl`; khung kéo thả viền đứt 1px nền nhạt, giữ input file thật; lịch sử tải lên là danh sách `divide-y`. `/settings`: danh sách nhãn–giá trị theo `@container` (chồng dưới 384px, nhãn 7rem rồi 12rem từ 576px), nhãn muted, giá trị `font-medium`; lỗi bảng cột Odoo là `Banner` lỗi
