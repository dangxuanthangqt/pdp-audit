import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import type { CheckStatus } from '@/lib/ui/status-meta';
import { howItWorksText } from './how-it-works-guide-text';

/** Every diagram is drawn on a 1000-wide grid and scaled to the column; the height is the diagram's own. */
export const WIDTH = 1000;

/** Text colour of a drawn text: the app's tokens, so the diagrams follow the theme like the rest of the page. */
const TEXT_TONE = {
  ink: 'fill-foreground',
  muted: 'fill-muted-foreground',
  head: 'fill-heading',
  onPrimary: 'fill-primary-foreground',
} as const;
type TextTone = keyof typeof TEXT_TONE;

const CARD_TONE = {
  plain: 'fill-surface stroke-border-strong drop-shadow-sm',
  soft: 'fill-background stroke-border',
  mint: 'fill-item-hover stroke-primary drop-shadow-sm',
  warm: 'fill-status-manual-bg stroke-status-manual/30 drop-shadow-sm',
  ghost: 'fill-background stroke-muted-foreground/50',
  solid: 'fill-primary stroke-primary drop-shadow-sm',
} as const;
type CardTone = keyof typeof CARD_TONE;

export function SvgText({ x, y, size = 14, weight = 400, tone = 'ink', anchor = 'start', mono = false, children }: {
  x: number; y: number; size?: number; weight?: number; tone?: TextTone; anchor?: 'start' | 'middle' | 'end'; mono?: boolean; children: ReactNode;
}) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} textAnchor={anchor} className={TEXT_TONE[tone]} fontFamily={mono ? 'ui-monospace, Consolas, monospace' : undefined}>
      {children}
    </text>
  );
}

/** Several lines of text one under the other; a line under 14px sits a little closer. */
export function SvgLines({ x, y, lines, anchor = 'start', gap = 20 }: {
  x: number; y: number; anchor?: 'start' | 'middle' | 'end'; gap?: number;
  lines: readonly { text: ReactNode; size?: number; weight?: number; tone?: TextTone }[];
}) {
  const step = (line: { size?: number }) => ((line.size ?? 14) >= 14 ? gap : gap - 3);
  return (
    <>
      {lines.map((line, i) => {
        const at = y + lines.slice(0, i).reduce((sum, previous) => sum + step(previous), 0);
        return <SvgText key={i} x={x} y={at} size={line.size} weight={line.weight} tone={line.tone} anchor={anchor}>{line.text}</SvgText>;
      })}
    </>
  );
}

export function SvgCard({ x, y, w, h, tone = 'plain', dashed = false }: { x: number; y: number; w: number; h: number; tone?: CardTone; dashed?: boolean }) {
  return <rect x={x} y={y} width={w} height={h} rx={16} strokeWidth={1.5} strokeDasharray={dashed ? '6 5' : undefined} className={CARD_TONE[tone]} />;
}

/** A numbered dot on a step or a question. */
export function SvgBadge({ cx, cy, n }: { cx: number; cy: number; n: number }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={13} className="fill-primary" />
      <SvgText x={cx} y={cy + 5} weight={700} tone="onPrimary" anchor="middle">{n}</SvgText>
    </>
  );
}

const PILL: Record<CheckStatus, { box: string; text: string; glyph: string }> = {
  PASS: { box: 'fill-status-pass-bg stroke-status-pass/25', text: 'fill-status-pass', glyph: '✓' },
  FAIL: { box: 'fill-status-fail-bg stroke-status-fail/25', text: 'fill-status-fail', glyph: '✕' },
  MANUAL: { box: 'fill-status-manual-bg stroke-status-manual/25', text: 'fill-status-manual', glyph: '!' },
  NO_REFERENCE: { box: 'fill-status-noref-bg stroke-status-noref/25', text: 'fill-status-noref', glyph: '?' },
  PENDING: { box: 'fill-status-pending-bg stroke-status-pending/25', text: 'fill-status-pending', glyph: '…' },
  SKIPPED: { box: 'fill-status-skipped-bg stroke-status-skipped/25', text: 'fill-status-skipped', glyph: '–' },
};

/** Width of a status pill, estimated from its label (the label comes from the UI language, so it is not fixed). */
export const pillWidth = (label: string, size = 13) => Math.round(label.length * size * 0.56 + size * 2.6);

/** The status as the app's badge draws it: glyph and word on the status colour. `anchor="end"` right-aligns it at `x`. */
export function SvgPill({ x, y, status, label, size = 13, anchor = 'start' }: {
  x: number; y: number; status: CheckStatus; label: string; size?: number; anchor?: 'start' | 'end';
}) {
  const w = pillWidth(label, size);
  const h = Math.round(size * 1.95);
  const left = anchor === 'end' ? x - w : x;
  const base = y + h / 2 + size * 0.36;
  const tone = PILL[status];
  return (
    <>
      <rect x={left} y={y} width={w} height={h} rx={h / 2} className={tone.box} />
      <text x={left + size * 1.15} y={base} fontSize={size} fontWeight={700} textAnchor="middle" className={tone.text}>{tone.glyph}</text>
      <text x={left + size * 1.95} y={base} fontSize={size} fontWeight={600} className={tone.text}>{label}</text>
    </>
  );
}

const ARROW_TONE = {
  gray: { line: 'stroke-muted-foreground/45', head: 'fill-muted-foreground/45', label: 'fill-muted-foreground', ring: 'stroke-muted-foreground/40' },
  green: { line: 'stroke-primary', head: 'fill-primary', label: 'fill-heading', ring: 'stroke-primary/50' },
} as const;

/** A line through `points` ending in an arrowhead, with an optional word in a pill at (`lx`, `ly`). Drawn as shapes, so no ids. */
export function SvgArrow({ points, label, tone = 'gray', dashed = false, lx, ly }: {
  points: readonly (readonly [number, number])[]; label?: string; tone?: keyof typeof ARROW_TONE; dashed?: boolean; lx?: number; ly?: number;
}) {
  const style = ARROW_TONE[tone];
  const [x0, y0] = points[points.length - 2]!;
  const [x1, y1] = points[points.length - 1]!;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [dx, dy] = [(x1 - x0) / len, (y1 - y0) / len];
  const [bx, by] = [x1 - dx * 10, y1 - dy * 10];
  const head = `${x1},${y1} ${bx - dy * 5},${by + dx * 5} ${bx + dy * 5},${by - dx * 5}`;
  const first = points[0]!;
  const mid = [(first[0] + x1) / 2, (first[1] + y1) / 2];
  const [cx, cy] = [lx ?? mid[0]!, ly ?? mid[1]!];
  const w = (label?.length ?? 0) * 7 + 18;
  return (
    <>
      <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" strokeWidth={2} strokeLinejoin="round" strokeDasharray={dashed ? '6 5' : undefined} className={style.line} />
      <polygon points={head} className={style.head} />
      {label ? (
        <>
          <rect x={cx - w / 2} y={cy - 11} width={w} height={22} rx={11} className={`fill-surface ${style.ring}`} />
          <text x={cx} y={cy + 4.5} fontSize={12.5} fontWeight={600} textAnchor="middle" className={style.label}>{label}</text>
        </>
      ) : null}
    </>
  );
}

/**
 * A diagram: a named figure holding one SVG and a sentence under it. The drawing carries its claim in `aria` (the same
 * facts are in the tables and lists of the section), it scrolls sideways in a focusable region on a phone instead of
 * shrinking its text, and it has no ids, so any number of them can share a page.
 */
export function DiagramFrame({ label, note, aria, height, children }: { label: string; note: string; aria: string; height: number; children: ReactNode }) {
  return (
    <figure className="flex min-w-0 flex-col gap-3 rounded-2xl bg-background p-4">
      <figcaption className="text-sm font-semibold text-heading">{label}</figcaption>
      <ScrollFadeRegion label={label}>
        <svg viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={aria} className="block h-auto w-full min-w-[640px]">
          {children}
        </svg>
      </ScrollFadeRegion>
      <p className="max-w-[72ch] text-sm/6 text-pretty text-muted-foreground">{note}</p>
    </figure>
  );
}

/** The page's translator plus the status names the app shows on its badges (`common.status`). */
export async function diagramText() {
  const t = await howItWorksText();
  const status = await getTranslations('common.status');
  return { t: (key: string) => t.text(`diagrams.${key}`), status: (s: CheckStatus) => status(s) };
}
