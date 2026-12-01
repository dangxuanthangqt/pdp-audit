import { DemoCard } from './design-system-section';
import { resolveToken, type TokenMap } from './read-design-tokens';

// Colour block of the review page: every swatch is painted with var(--token) and labelled with the token name and the
// value read from tokens.css, so what you see is exactly what the components use.

const GROUPS: Array<{ title: string; tokens: Array<[string, string]> }> = [
  {
    title: 'Nền và chữ',
    tokens: [
      ['--background', 'Nền trang'],
      ['--surface', 'Card, ô nhập, header'],
      ['--foreground', 'Chữ chính'],
      ['--muted-foreground', 'Chữ phụ, nhãn, placeholder'],
      ['--secondary', 'Mục menu đang chọn'],
      ['--item-hover', 'Nền rê, nền đang chọn nhạt'],
      ['--surface-hover', 'Nền rê dòng bảng'],
    ],
  },
  {
    title: 'Mint sương',
    tokens: [
      ['--heading', 'Tiêu đề, chữ trên nền mint'],
      ['--background-glow', 'Vệt sáng ở góc nền trang'],
      ['--hero-from', 'Khối chính · đầu gradient'],
      ['--hero-to', 'Khối chính · cuối gradient'],
    ],
  },
  {
    title: 'Màu nhấn (Xanh lá)',
    tokens: [
      ['--primary', 'Nút chính'],
      ['--primary-hover', 'Nút chính lúc rê'],
      ['--primary-foreground', 'Chữ trên nút chính'],
      ['--accent-to', 'Đầu kia gradient (Xanh ngọc)'],
    ],
  },
  {
    title: 'Sắc phân loại (Vivid): chỉ icon, chấm, biểu đồ',
    tokens: [
      ['--cat-1', 'Loại 1'],
      ['--cat-2', 'Loại 2'],
      ['--cat-3', 'Loại 3'],
      ['--cat-4', 'Loại 4'],
    ],
  },
  {
    title: 'Viền',
    tokens: [
      ['--border', 'Đường tóc: card, đường chia'],
      ['--border-strong', 'Nút viền, khung app'],
      ['--border-control', 'Ô nhập, select, checkbox'],
      ['--border-focus', 'Viền ô đang gõ'],
    ],
  },
  {
    title: 'Nguy hiểm và lỗi',
    tokens: [
      ['--danger', 'Chữ nút xoá (rose)'],
      ['--danger-bg', 'Nền nút xoá'],
      ['--error', 'Viền ô sai'],
      ['--error-text', 'Câu lỗi dưới ô'],
    ],
  },
  {
    title: 'Trạng thái kiểm tra',
    tokens: [
      ['--status-pass-fg', 'Đạt · chữ'],
      ['--status-pass-bg', 'Đạt · nền'],
      ['--status-fail-fg', 'Lỗi · chữ'],
      ['--status-fail-bg', 'Lỗi · nền'],
      ['--status-manual-fg', 'Kiểm thủ công, Thiếu tham chiếu · chữ'],
      ['--status-manual-bg', 'Kiểm thủ công, Thiếu tham chiếu · nền'],
      ['--status-pending-fg', 'Chờ xử lý, Bỏ qua · chữ'],
      ['--status-pending-bg', 'Chờ xử lý, Bỏ qua · nền'],
    ],
  },
];

export function ColorSwatches({ tokens }: { tokens: TokenMap }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {GROUPS.map((group) => (
        <DemoCard key={group.title} title={group.title}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {group.tokens.map(([name, role]) => (
              <li key={name} className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="size-10 shrink-0 rounded-xl ring-1 ring-foreground/10 ring-inset" style={{ background: `var(${name})` }} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{role}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    {name} · {resolveToken(name, tokens)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </DemoCard>
      ))}
    </div>
  );
}
