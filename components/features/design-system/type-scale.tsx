import { DemoCard } from './design-system-section';

// Type block: the seven-step scale of budgets.md in real Vietnamese sentences (T5: ữ, ợ, ằ, ệ… must render cleanly),
// one family (Inter), roles by weight (T2). No tracking-tight below text-3xl.

const SCALE = [
  { cls: 'text-3xl font-semibold', meta: 'text-3xl · 30px · 600', use: 'Chỉ cho số lớn của trang trình diễn', text: 'Mùa Giáng sinh 2026' },
  { cls: 'text-2xl font-semibold', meta: 'text-2xl · 24px · 600', use: 'Con số trong card số liệu', text: '1.284 sản phẩm đã quét' },
  { cls: 'text-xl font-semibold', meta: 'text-xl · 20px · 600', use: 'Tên trang', text: 'Kiểm tra trang sản phẩm' },
  { cls: 'text-lg font-semibold', meta: 'text-lg · 18px · 600', use: 'Tiêu đề khối, tiêu đề hộp thoại', text: 'Ưu tiên mùa sắp tới' },
  { cls: 'text-base font-semibold', meta: 'text-base · 16px · 600', use: 'Tiêu đề card', text: 'Những sản phẩm được đánh dấu Done' },
  { cls: 'text-sm', meta: 'text-sm · 14px · 400 · mặc định', use: 'Chữ nội dung, dòng bảng, mô tả', text: 'Người soát đã ký Done; những dữ liệu lỗi được gửi lại bằng file Excel cho đội nội dung.' },
  { cls: 'text-sm font-medium', meta: 'text-sm · 14px · 500', use: 'Nhãn nút, nhãn ô nhập', text: 'Quét lại collection' },
  { cls: 'text-xs text-muted-foreground', meta: 'text-xs · 12px · 400', use: 'Nhãn phụ, thời gian, gợi ý', text: 'Cập nhật lúc 08:30 · 16/09, dữ liệu Odoo đã cũ hơn 24 giờ' },
];

export function TypeScale() {
  return (
    <DemoCard>
      <ul className="flex flex-col divide-y divide-border">
        {SCALE.map((row) => (
          <li key={row.meta} className="grid gap-1 py-4 first:pt-0 last:pb-0 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-6">
            <div className="text-xs text-muted-foreground">
              <p className="font-mono">{row.meta}</p>
              <p className="mt-0.5">{row.use}</p>
            </div>
            <p className={`${row.cls} min-w-0 text-pretty text-foreground`}>{row.text}</p>
          </li>
        ))}
        <li className="grid gap-1 py-4 last:pb-0 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-6">
          <div className="text-xs text-muted-foreground">
            <p className="font-mono">.num · code</p>
            <p className="mt-0.5">Số xếp cột: số đều bề rộng (T16). Mã, SKU: font đơn cách hệ thống (T17)</p>
          </div>
          <div className="flex min-w-0 flex-col gap-1 text-sm text-foreground">
            <p className="num text-pretty">{'111.111\u00a0· 404.040\u00a0· 12.908\u00a0· $15.99\u00a0· $1,284.50'}</p>
            <p>
              Mã sản phẩm <code className="text-xs">LP-10293-XMAS-25</code> trong collection <code className="text-xs">holiday-card-packs</code>
            </p>
          </div>
        </li>
      </ul>
    </DemoCard>
  );
}
