import { DiagramFrame, diagramText, SvgArrow, SvgCard, SvgText } from './how-it-works-diagram-kit';
import { howItWorksText } from './how-it-works-guide-text';

/** The forward path of a product (docs/spec/05 §7), each stage with the step that leads to the next one. */
const STAGES = [
  { id: 'unchecked', x: 24, tone: 'plain', text: 'muted' },
  { id: 'checked', x: 288, tone: 'plain', text: 'head' },
  { id: 'reviewed', x: 552, tone: 'plain', text: 'head' },
  { id: 'done', x: 816, tone: 'solid', text: 'onPrimary' },
] as const;
const EDGES = ['check', 'review', 'done'] as const;
const W = 160;

/** The lifecycle as a picture: three steps forward, and the way back when the content of a Done product changes. */
export async function HowItWorksLifecycleDiagram() {
  const { t } = await diagramText();
  const page = await howItWorksText();
  const reopened = page.text('review.lifecycle.reopened');
  const pill = reopened.length * 7 + 36;
  return (
    <DiagramFrame label={page.text('review.lifecycle.label')} note={t('lifecycle.note')} aria={t('lifecycle.aria')} height={228}>
      {STAGES.map(({ id, x, tone, text }, i) => (
        <g key={id}>
          <SvgCard x={x} y={40} w={W} h={70} tone={tone} />
          <SvgText x={x + W / 2} y={82} size={16} weight={700} tone={text} anchor="middle">{page.text(`review.lifecycle.${id}`)}</SvgText>
          {i > 0 ? (
            <SvgArrow points={[[STAGES[i - 1]!.x + W + 2, 75], [x - 2, 75]]} label={t(`lifecycle.${EDGES[i - 1]}`)} />
          ) : null}
        </g>
      ))}
      <path d="M896 112C896 210 368 210 368 120" fill="none" strokeWidth={2} className="stroke-primary" />
      <polygon points="368,114 362,128 374,128" className="fill-primary" />
      <rect x={632 - pill / 2} y={168} width={pill} height={28} rx={14} className="fill-surface stroke-primary/50" />
      <SvgText x={632} y={187} size={13} weight={600} tone="head" anchor="middle">{reopened}</SvgText>
    </DiagramFrame>
  );
}
