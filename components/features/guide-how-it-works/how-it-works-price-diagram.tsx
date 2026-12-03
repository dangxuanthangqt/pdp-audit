import type { CheckStatus } from '@/lib/ui/status-meta';
import { DiagramFrame, diagramText, SvgArrow, SvgBadge, SvgCard, SvgLines, SvgPill, SvgText } from './how-it-works-diagram-kit';

/** Why the price cannot be compared, in the order the check stops (docs/spec/02 §4). */
const STOPS: readonly { id: string; top: number; status: CheckStatus }[] = [
  { id: 'q1', top: 16, status: 'MANUAL' },
  { id: 'q2', top: 140, status: 'MANUAL' },
  { id: 'q3', top: 264, status: 'NO_REFERENCE' },
];
/** The four ways a price that can be compared turns out (docs/spec/02 §5.1). */
const OUTCOMES: readonly { id: string; top: number; status: CheckStatus; sub: boolean }[] = [
  { id: 'b1', top: 388, status: 'PASS', sub: false },
  { id: 'b2', top: 458, status: 'FAIL', sub: true },
  { id: 'b3', top: 528, status: 'PASS', sub: true },
  { id: 'b4', top: 598, status: 'MANUAL', sub: true },
];

/** §4 as a picture: three reasons to stop, then the four results of comparing the site price with the reference. */
export async function HowItWorksPriceDiagram() {
  const { t, status } = await diagramText();
  return (
    <DiagramFrame label={t('price.label')} note={t('price.note')} aria={t('price.aria')} height={680}>
      {STOPS.map(({ id, top, status: result }, i) => (
        <g key={id}>
          <SvgCard x={24} y={top} w={400} h={88} />
          <SvgBadge cx={50} cy={top + 28} n={i + 1} />
          <SvgLines x={74} y={top + 34} gap={22} lines={[
            { text: t(`price.${id}.l1`), size: 16, weight: 700, tone: 'head' },
            { text: t(`price.${id}.l2`), size: 16, weight: 700, tone: 'head' },
          ]} />
          <SvgCard x={540} y={top} w={436} h={88} tone="soft" />
          <SvgPill x={558} y={top + 16} status={result} label={status(result)} />
          <SvgText x={558} y={top + 68} size={13} tone="muted">{t(`price.${id}.note`)}</SvgText>
          <SvgArrow points={[[426, top + 44], [538, top + 44]]} tone="green" label={t('yes')} />
          <SvgArrow points={[[224, top + 90], [224, top + 124]]} label={t('no')} lx={284} ly={top + 106} />
        </g>
      ))}
      <SvgCard x={24} y={388} w={400} h={96} tone="mint" />
      <SvgLines x={48} y={420} gap={22} lines={[
        { text: t('price.compare.l1'), size: 16, weight: 700, tone: 'head' },
        { text: t('price.compare.l2'), size: 16, weight: 700, tone: 'head' },
      ]} />
      <SvgText x={48} y={466} size={12.5} tone="muted">{t('price.compare.sub')}</SvgText>
      <path d="M426 436H470M470 419V629" fill="none" strokeWidth={2} className="stroke-muted-foreground/45" />
      {OUTCOMES.map(({ id, top, status: result, sub }) => (
        <g key={id}>
          <SvgArrow points={[[470, top + 31], [538, top + 31]]} />
          <SvgCard x={540} y={top} w={436} h={62} tone="soft" />
          <SvgLines x={556} y={top + (sub ? 26 : 36)} gap={18} lines={[
            { text: t(`price.${id}.label`), weight: 700, tone: 'head' },
            ...(sub ? [{ text: t(`price.${id}.sub`), size: 12, tone: 'muted' as const }] : []),
          ]} />
          <SvgPill x={960} y={top + 16} status={result} label={status(result)} size={12} anchor="end" />
        </g>
      ))}
    </DiagramFrame>
  );
}
