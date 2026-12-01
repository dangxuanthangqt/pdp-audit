import { DemoCard } from './design-system-section';

// Spacing, radius, the border roles side by side, and the two overlay shadows (M15: in-page blocks have none).

const SPACING = [4, 8, 12, 16, 20, 24, 32, 40];
const RADII = [
  { cls: 'rounded-md', label: 'rounded-md', use: '6px · checkbox' },
  { cls: 'rounded-xl', label: 'rounded-xl', use: '12px · ô nhập, select' },
  { cls: 'rounded-card', label: 'rounded-card', use: '20px · card, hộp thoại' },
  { cls: 'rounded-sidebar', label: 'rounded-sidebar', use: '24px · sidebar dạng card (phase 02)' },
  { cls: 'rounded-full', label: 'rounded-full', use: 'Nút, badge, chip' },
];
const BORDERS = [
  { cls: 'border-border', label: 'border-border', use: 'Đường tóc mint: đường chia, viền nút phụ, hộp thoại' },
  { cls: 'border-border-strong', label: 'border-border-strong', use: 'Bậc đậm hơn: khung app' },
  { cls: 'border-border-control', label: 'border-border-control', use: 'Ô nhập, select, checkbox (3:1)' },
  { cls: 'border-focus', label: 'border-focus', use: 'Ô đang gõ (trung tính)' },
];

export function Foundations() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <DemoCard title="Khoảng cách">
        <ul className="flex flex-col gap-2">
          {SPACING.map((px) => (
            <li key={px} className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="num w-10 shrink-0">{px}px</span>
              <span aria-hidden="true" className="h-3 rounded-full bg-foreground/15" style={{ width: px * 2 }} />
            </li>
          ))}
        </ul>
      </DemoCard>
      <DemoCard title="Bo góc">
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-4">
          {RADII.map((r) => (
            <li key={r.cls} className="flex items-center gap-3">
              <span aria-hidden="true" className={`size-12 shrink-0 border border-border-strong bg-background ${r.cls}`} />
              <span className="min-w-0 text-xs">
                <span className="block font-mono whitespace-nowrap text-foreground">{r.label}</span>
                <span className="block text-pretty text-muted-foreground">{r.use}</span>
              </span>
            </li>
          ))}
        </ul>
      </DemoCard>
      <DemoCard title="Viền: các vai đặt cạnh nhau">
        <ul className="grid gap-3 sm:grid-cols-2">
          {BORDERS.map((b) => (
            <li key={b.cls} className="flex flex-col gap-2">
              <span aria-hidden="true" className={`h-12 rounded-xl border-2 bg-surface ${b.cls}`} />
              <span className="text-xs">
                <span className="block font-mono text-foreground">{b.label}</span>
                <span className="block text-pretty text-muted-foreground">{b.use}</span>
              </span>
            </li>
          ))}
        </ul>
      </DemoCard>
      <DemoCard title="Bóng: card, card rê, nút chính, lớp nổi">
        <div className="grid grid-cols-2 gap-4 rounded-xl bg-background p-4">
          <div className="flex flex-col gap-2">
            <span aria-hidden="true" className="h-16 rounded-card bg-surface shadow-card" />
            <span className="text-xs text-muted-foreground">shadow-card · card</span>
          </div>
          <div className="flex flex-col gap-2">
            <span aria-hidden="true" className="h-16 rounded-card bg-surface shadow-card-hover" />
            <span className="text-xs text-pretty text-muted-foreground">shadow-card-hover · card bấm được lúc rê</span>
          </div>
          <div className="flex flex-col gap-2">
            <span aria-hidden="true" className="h-16 rounded-xl border border-border bg-surface-overlay shadow-popover" />
            <span className="text-xs text-muted-foreground">shadow-popover · menu, toast</span>
          </div>
          <div className="flex flex-col gap-2">
            <span aria-hidden="true" className="h-16 rounded-card border border-border bg-surface shadow-modal" />
            <span className="text-xs text-muted-foreground">shadow-modal · hộp thoại, panel</span>
          </div>
        </div>
      </DemoCard>
    </div>
  );
}
