import { tokenContrast, type TokenMap } from './read-design-tokens';

// Contrast pairs measured live from tokens.css. The ratio column shows the number only; ONLY a failing pair gets a label
// (D9: eleven identical "pass" labels hide the one that fails).

const PAIRS: Array<{ fg: string; bg: string; use: string; min: 3 | 4.5 }> = [
  { fg: '--foreground', bg: '--background', use: 'Chữ chính trên nền trang', min: 4.5 },
  { fg: '--foreground', bg: '--surface', use: 'Chữ chính trên card', min: 4.5 },
  { fg: '--muted-foreground', bg: '--surface', use: 'Chữ phụ trên card', min: 4.5 },
  { fg: '--muted-foreground', bg: '--background', use: 'Chữ phụ trên nền trang', min: 4.5 },
  { fg: '--muted-foreground', bg: '--background-glow', use: 'Chữ phụ trên vệt sáng góc trang', min: 4.5 },
  { fg: '--muted-foreground', bg: '--item-hover', use: 'Chữ phụ trên nền rê mint', min: 4.5 },
  { fg: '--muted-foreground', bg: '--secondary', use: 'Chữ phụ trên mục đang chọn', min: 4.5 },
  { fg: '--muted-foreground', bg: '--hero-to', use: 'Chữ phụ trên khối chính (đầu đậm)', min: 4.5 },
  { fg: '--heading', bg: '--background', use: 'Tiêu đề trên nền trang', min: 4.5 },
  { fg: '--heading', bg: '--secondary', use: 'Chữ mục menu đang chọn', min: 4.5 },
  { fg: '--heading', bg: '--hero-to', use: 'Số, tiêu đề trên khối chính', min: 4.5 },
  { fg: '--heading', bg: '--surface', use: 'Chữ nút phụ', min: 4.5 },
  { fg: '--primary-foreground', bg: '--primary', use: 'Chữ trên nút chính', min: 4.5 },
  { fg: '--primary-foreground', bg: '--accent-to', use: 'Chữ trên đầu kia của gradient nút chính', min: 4.5 },
  { fg: '--danger', bg: '--danger-bg', use: 'Nút xoá', min: 4.5 },
  { fg: '--error-text', bg: '--surface', use: 'Câu lỗi dưới ô', min: 4.5 },
  { fg: '--status-pass-fg', bg: '--status-pass-bg', use: 'Badge Đạt', min: 4.5 },
  { fg: '--status-fail-fg', bg: '--status-fail-bg', use: 'Badge Lỗi', min: 4.5 },
  { fg: '--status-manual-fg', bg: '--status-manual-bg', use: 'Badge Kiểm thủ công, Thiếu tham chiếu', min: 4.5 },
  { fg: '--status-pending-fg', bg: '--status-pending-bg', use: 'Badge Chờ xử lý, Bỏ qua', min: 4.5 },
  { fg: '--border-control', bg: '--surface', use: 'Viền ô nhập, checkbox (phi chữ)', min: 3 },
  { fg: '--border-focus', bg: '--surface', use: 'Viền focus (phi chữ)', min: 3 },
  { fg: '--primary', bg: '--background', use: 'Mép nút chính trên nền trang (phi chữ)', min: 3 },
];

/** Text pairs show "Aa"; non-text pairs (min 3) show a 2px line in the foreground colour, which is what is measured. */
function Sample({ fg, bg, min }: { fg: string; bg: string; min: 3 | 4.5 }) {
  const frame = 'inline-flex h-8 w-12 shrink-0 items-center justify-center rounded-lg ring-1 ring-foreground/10 ring-inset';
  if (min === 3) {
    return (
      <span aria-hidden="true" className={frame} style={{ background: `var(${bg})` }}>
        <span className="h-0.5 w-8 rounded-full" style={{ background: `var(${fg})` }} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={`${frame} text-sm font-medium`} style={{ color: `var(${fg})`, background: `var(${bg})` }}>
      Aa
    </span>
  );
}

function Ratio({ ratio, min }: { ratio: number | null; min: 3 | 4.5 }) {
  const fails = ratio === null || ratio < min;
  return (
    <span className="num whitespace-nowrap text-foreground">
      {ratio === null ? '?' : `${ratio.toFixed(2)}:1`}
      {fails ? <span className="ml-2 rounded-full bg-status-manual-bg px-2 py-0.5 text-xs font-medium text-status-manual">{`Dưới ${min}:1`}</span> : null}
    </span>
  );
}

export function ContrastTable({ tokens }: { tokens: TokenMap }) {
  const rows = PAIRS.map((pair) => ({ ...pair, ratio: tokenContrast(pair.fg, pair.bg, tokens) }));
  return (
    <div className="overflow-x-auto rounded-card bg-surface shadow-card">
      {/* Under sm the table becomes a list of rows (R9): no sideways scroll on a phone. */}
      <ul className="divide-y divide-border sm:hidden">
        {rows.map(({ fg, bg, use, min, ratio }) => (
          <li key={`${fg}-${bg}`} className="flex items-start gap-3 px-4 py-3">
            <Sample fg={fg} bg={bg} min={min} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-pretty text-foreground">{use}</span>
              <span className="mt-0.5 block font-mono text-xs [overflow-wrap:anywhere] text-muted-foreground">{`${fg} / ${bg}`}</span>
            </span>
            <span className="shrink-0 text-sm">
              <Ratio ratio={ratio} min={min} />
            </span>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-sm sm:table">
        <caption className="sr-only">Tỉ lệ tương phản của các cặp màu đang dùng</caption>
        <thead className="border-b border-border text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Mẫu</th>
            <th scope="col" className="px-4 py-3 font-medium">Dùng cho</th>
            <th scope="col" className="hidden px-4 py-3 font-medium xl:table-cell">Chữ / nền</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Tỉ lệ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ fg, bg, use, min, ratio }) => (
            <tr key={`${fg}-${bg}`} className="border-b border-border last:border-b-0">
              <td className="px-4 py-2.5">
                <Sample fg={fg} bg={bg} min={min} />
              </td>
              <td className="px-4 py-2.5 text-pretty text-foreground">{use}</td>
              <td className="hidden px-4 py-2.5 font-mono text-xs text-muted-foreground xl:table-cell">{`${fg} / ${bg}`}</td>
              <td className="px-4 py-2.5 text-right">
                <Ratio ratio={ratio} min={min} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
