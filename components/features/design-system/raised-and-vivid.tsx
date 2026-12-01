import { BadgeCheck, ChevronRight } from 'lucide-react';
import { DemoCard, StateExample } from './design-system-section';

// Raised surface (P7) and the Vivid accent (P17). Gradient is counted PER SCREEN: the primary button + ONE hero block
// + ONE chart point, nothing else (no gradient tabs, headers, badges, status). The pair is the skill's own row for Xanh lá
// (brand-tokens.md: Xanh lá -> Xanh ngọc); note it passes the emerald hue of PASS (~162°), see the phase-01 report.

const RAISED = 'flex items-center gap-3 rounded-card bg-surface p-4 shadow-card transition-shadow sm:p-5';

function RaisedCard({ className = '' }: { className?: string }) {
  return (
    <a href="#raised" className={`${RAISED} ${className}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-heading">Holiday Card Packs</span>
        <span className="mt-0.5 block text-xs text-pretty text-muted-foreground">{'128 sản phẩm\u00a0· quét lúc 08:30\u00a0· 16/09'}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </a>
  );
}

export function RaisedAndVivid() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <DemoCard title="Card Mint sương: trắng, bo 20px, bóng mềm, không viền; rê vào bóng đậm hơn, không nhấc">
        <div id="raised" className="grid gap-x-4 gap-y-5 rounded-xl bg-background p-4 sm:grid-cols-2">
          <StateExample label="Thường">
            <RaisedCard className="hover:shadow-card-hover" />
          </StateExample>
          <StateExample label="Rê" demoState="hover">
            <RaisedCard className="shadow-card-hover" />
          </StateExample>
        </div>
      </DemoCard>
      <DemoCard title="Khối chính (một khối mỗi màn): gradient mint pastel, ô icon gradient nhấn">
        {/* Mint sương hero: pastel mint gradient fill (no solid green block); text forest green / muted */}
        <div className="flex items-center gap-4 rounded-card bg-linear-to-br from-hero-from to-hero-to p-5">
          <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary to-accent-to text-primary-foreground">
            <BadgeCheck className="size-6" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">Tiến độ Done mùa Giáng sinh 2026</span>
            <span className="num mt-0.5 block text-2xl font-semibold text-heading">1.047 / 1.284</span>
          </span>
        </div>
        <p className="text-xs text-pretty text-muted-foreground">
          Gradient nhấn xanh lá chỉ ở ô icon trong khối chính và ở nút chính. Số dùng màu tiêu đề xanh rừng.
        </p>
      </DemoCard>
    </div>
  );
}
