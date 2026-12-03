import { DiagramFrame, diagramText, SvgArrow, SvgBadge, SvgCard, SvgLines, SvgPill, SvgText } from './how-it-works-diagram-kit';
import { howItWorksText } from './how-it-works-guide-text';

/** The three sources: left edge, and the stripe colour that tells them apart (same three the section above names). */
const SOURCES = [
  { id: 'web', x: 24, stripe: 'fill-sky-700' },
  { id: 'odoo', x: 352, stripe: 'fill-violet-700' },
  { id: 'rules', x: 680, stripe: 'fill-primary' },
] as const;
/** The five stages of one check, left to right (docs/spec/README.md §5): left edge and width. */
const STAGES = [
  { id: 'gate', x: 24, w: 140, lines: ['l1', 'l2', 'l3'] },
  { id: 'checks', x: 194, w: 188, lines: ['l1', 'l2'] },
  { id: 'rows', x: 412, w: 176, lines: ['l1', 'l2'] },
  { id: 'product', x: 618, w: 176, lines: ['l1', 'l2'] },
  { id: 'review', x: 824, w: 150, lines: ['l1', 'l2'] },
] as const;
const STAGE_TOP = 270;
const STAGE_BOTTOM = 396;

/** The whole page in one picture: three sources in, five stages, one status per product out. */
export async function HowItWorksOverviewDiagram() {
  const { t, status } = await diagramText();
  const sources = await howItWorksText();
  return (
    <DiagramFrame label={t('overview.label')} note={t('overview.note')} aria={t('overview.aria')} height={580}>
      {SOURCES.map(({ id, x, stripe }) => (
        <g key={id}>
          <SvgCard x={x} y={16} w={296} h={92} />
          <rect x={x} y={16} width={8} height={92} rx={4} className={stripe} />
          <SvgLines x={x + 28} y={46} gap={22} lines={[
            { text: sources.text(`sources.${id}.title`), size: 16, weight: 700, tone: 'head' },
            { text: sources.text(`sources.${id}.role`), size: 13, weight: 500, tone: 'muted' },
            { text: t(`overview.${id}`), size: 13 },
          ]} />
        </g>
      ))}
      <SvgCard x={24} y={150} w={624} h={56} tone="mint" />
      <SvgText x={336} y={184} size={15} weight={700} tone="head" anchor="middle">{t('overview.match')}</SvgText>
      <SvgArrow points={[[172, 110], [172, 148]]} />
      <SvgArrow points={[[500, 110], [500, 148]]} />
      <SvgArrow points={[[94, 208], [94, STAGE_TOP - 2]]} />
      {STAGES.map(({ id, x, w, lines }, i) => (
        <g key={id}>
          <SvgCard x={x} y={STAGE_TOP} w={w} h={STAGE_BOTTOM - STAGE_TOP} />
          <SvgBadge cx={x + 24} cy={STAGE_TOP + 24} n={i + 1} />
          <SvgText x={x + 16} y={STAGE_TOP + 62} size={13.5} weight={700} tone="head">{t(`overview.${id}.title`)}</SvgText>
          <SvgLines x={x + 16} y={STAGE_TOP + 82} gap={17} lines={lines.map((line) => ({ text: t(`overview.${id}.${line}`), size: 12.5, tone: 'muted' as const }))} />
          {i > 0 ? <SvgArrow points={[[STAGES[i - 1]!.x + STAGES[i - 1]!.w + 2, 322], [x - 2, 322]]} /> : null}
        </g>
      ))}
      <SvgArrow points={[[828, 110], [828, 240], [288, 240], [288, STAGE_TOP - 2]]} tone="green" label={t('overview.rulesArrow')} lx={558} ly={240} />
      <SvgCard x={24} y={440} w={170} h={118} tone="warm" />
      <SvgText x={40} y={468} size={13.5} weight={700} tone="head">{t('overview.stop')}</SvgText>
      <SvgPill x={40} y={482} status="SKIPPED" label={status('SKIPPED')} size={12} />
      <SvgPill x={40} y={514} status="MANUAL" label={status('MANUAL')} size={12} />
      <SvgArrow points={[[94, STAGE_BOTTOM + 2], [94, 438]]} label={t('overview.stopArrow')} lx={94} ly={418} />
      <SvgCard x={214} y={440} w={196} h={76} tone="ghost" dashed />
      <SvgLines x={230} y={468} lines={[
        { text: t('overview.image.title'), weight: 700, tone: 'head' },
        { text: t('overview.image.sub'), size: 12.5, tone: 'muted' },
      ]} />
      <SvgArrow points={[[412, 478], [500, 478], [500, STAGE_BOTTOM + 2]]} dashed label={t('overview.imageArrow')} lx={456} ly={478} />
    </DiagramFrame>
  );
}
