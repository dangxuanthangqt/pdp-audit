import { DiagramFrame, diagramText, SvgArrow, SvgBadge, SvgCard, SvgLines, SvgPill, SvgText, pillWidth } from './how-it-works-diagram-kit';
import type { CheckStatus } from '@/lib/ui/status-meta';

/** The three pre-checks in the order they are asked (docs/spec/02 §3); each result is a status the reader sees. */
const ROWS = [
  { id: 'q1', top: 16, outcomes: [{ status: 'SKIPPED', text: 'r1' }], note: null },
  { id: 'q2', top: 166, outcomes: [{ status: 'SKIPPED', text: 'r2' }], note: 'r2note' },
  { id: 'q3', top: 316, outcomes: [{ status: 'MANUAL', code: 'price, name_pattern' }, { status: 'SKIPPED', text: 'r3b' }], note: 'r3note' },
] as const satisfies readonly { id: string; top: number; outcomes: readonly { status: CheckStatus; text?: string; code?: string }[]; note: string | null }[];

/** §3 as a picture: three questions top to bottom, a "Yes" leaves with its result, a "No" goes on to the next question. */
export async function HowItWorksGateDiagram() {
  const { t, status } = await diagramText();
  return (
    <DiagramFrame label={t('gate.label')} note={t('gate.note')} aria={t('gate.aria')} height={560}>
      {ROWS.map(({ id, top, outcomes, note }, i) => (
        <g key={id}>
          <SvgCard x={24} y={top} w={400} h={112} />
          <SvgBadge cx={50} cy={top + 30} n={i + 1} />
          <SvgLines x={74} y={top + 36} gap={22} lines={[
            { text: t(`gate.${id}.l1`), size: 16, weight: 700, tone: 'head' },
            { text: t(`gate.${id}.l2`), size: 16, weight: 700, tone: 'head' },
          ]} />
          <SvgText x={74} y={top + 92} size={12.5} tone="muted">{t(`gate.${id}.sub`)}</SvgText>
          <SvgCard x={540} y={top} w={436} h={112} tone="soft" />
          {outcomes.map((outcome, row) => {
            const label = status(outcome.status);
            const y = top + 18 + row * 36;
            return (
              <g key={row}>
                <SvgPill x={558} y={y} status={outcome.status} label={label} />
                <SvgText x={558 + pillWidth(label) + 12} y={y + 18} weight={500} mono={'code' in outcome}>
                  {'code' in outcome ? outcome.code : t(`gate.${outcome.text}`)}
                </SvgText>
              </g>
            );
          })}
          {note ? <SvgText x={558} y={top + 98} size={12.5} tone="muted">{t(`gate.${note}`)}</SvgText> : null}
          <SvgArrow points={[[426, top + 56], [538, top + 56]]} tone="green" label={t('yes')} />
          <SvgArrow points={[[224, top + 114], [224, i < 2 ? top + 148 : 466]]} label={t('no')} lx={284} ly={top + 132} />
        </g>
      ))}
      <SvgCard x={24} y={468} w={400} h={76} tone="mint" />
      <SvgLines x={48} y={498} gap={22} lines={[
        { text: t('gate.afterTitle'), size: 15, weight: 700, tone: 'head' },
        { text: t('gate.afterBody'), size: 13.5 },
      ]} />
    </DiagramFrame>
  );
}
