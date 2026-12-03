import { STATUSES } from '@/lib/checks/model';
import type { CheckStatus } from '@/lib/ui/status-meta';
import { DiagramFrame, diagramText, pillWidth, SvgArrow, SvgCard, SvgPill, SvgText, WIDTH } from './how-it-works-diagram-kit';

type Row = 'price' | 'name' | 'description' | 'image';
const ROWS: readonly Row[] = ['price', 'name', 'description', 'image'];
/** Two worked cases: the product takes the worst status of its rows; `decides` is the row that sets it. */
const CASES: readonly { id: string; x: number; rows: Record<Row, CheckStatus>; decides: Row; product: CheckStatus }[] = [
  { id: 'caseA', x: 24, rows: { price: 'PASS', name: 'PASS', description: 'PASS', image: 'PENDING' }, decides: 'image', product: 'PENDING' },
  { id: 'caseB', x: 512, rows: { price: 'PASS', name: 'FAIL', description: 'PASS', image: 'PENDING' }, decides: 'name', product: 'FAIL' },
];
/** Outline of the deciding row, by the status it holds. */
const RING: Partial<Record<CheckStatus, string>> = { FAIL: 'fill-status-fail-bg stroke-status-fail', PENDING: 'fill-status-pending-bg stroke-status-pending' };

/** §7 as a picture: the status of each row, the status of the product they add up to, and the severity order. */
export async function HowItWorksRollupDiagram() {
  const { t, status } = await diagramText();
  const gap = 34;
  const widths = STATUSES.map((s) => pillWidth(status(s), 14));
  const start = (WIDTH - widths.reduce((a, b) => a + b, 0) - gap * (STATUSES.length - 1)) / 2;
  const leftOf = (i: number) => start + widths.slice(0, i).reduce((sum, w) => sum + w + gap, 0);
  return (
    <DiagramFrame label={t('rollup.label')} note={t('rollup.note')} aria={t('rollup.aria')} height={500}>
      {CASES.map((c) => (
        <g key={c.id}>
          <SvgCard x={c.x} y={16} w={464} h={372} />
          <SvgText x={c.x + 24} y={50} size={15} weight={700} tone="head">{t(`rollup.${c.id}`)}</SvgText>
          {ROWS.map((row, i) => {
            const y = 70 + i * 48;
            return (
              <g key={row}>
                {row === c.decides ? <rect x={c.x + 12} y={y - 4} width={440} height={42} rx={12} strokeWidth={2} className={RING[c.rows[row]]} /> : null}
                <SvgText x={c.x + 28} y={y + 22} size={14.5} weight={600}>{t(`rollup.rows.${row}`)}</SvgText>
                <SvgPill x={c.x + 436} y={y + 3} status={c.rows[row]} label={status(c.rows[row])} anchor="end" />
              </g>
            );
          })}
          <SvgArrow points={[[c.x + 232, 266], [c.x + 232, 304]]} tone="green" label={t('rollup.worst')} lx={c.x + 232} ly={285} />
          <rect x={c.x + 12} y={308} width={440} height={60} rx={14} className="fill-item-hover" />
          <SvgText x={c.x + 28} y={345} size={15} weight={700} tone="head">{t('rollup.product')}</SvgText>
          <SvgPill x={c.x + 436} y={321} status={c.product} label={status(c.product)} size={15} anchor="end" />
        </g>
      ))}
      <SvgText x={500} y={428} size={13.5} weight={600} tone="muted" anchor="middle">{t('rollup.order')}</SvgText>
      {STATUSES.map((s, i) => {
        const left = leftOf(i);
        return (
          <g key={s}>
            <SvgPill x={left} y={452} status={s} label={status(s)} size={14} />
            {i < STATUSES.length - 1 ? <SvgText x={left + widths[i]! + gap / 2} y={475} size={22} weight={700} tone="muted" anchor="middle">›</SvgText> : null}
          </g>
        );
      })}
    </DiagramFrame>
  );
}
