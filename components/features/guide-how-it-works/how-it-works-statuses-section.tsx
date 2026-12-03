import { Block, TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { Panel } from '@/components/features/shared/panel';
import { StatusBadge } from '@/components/status/status-badge';
import { STATUSES } from '@/lib/checks/model';
import { howItWorksText } from './how-it-works-guide-text';
import { HowItWorksRollupDiagram } from './how-it-works-rollup-diagram';

/**
 * §7: the six statuses in the app's own severity order (`STATUSES`, most serious first: the product's status is the worst of
 * its rows), each with the badge the reader sees in a collection, then what a result row holds.
 */
export async function HowItWorksStatusesSection() {
  const t = await howItWorksText();
  return (
    <Panel id="statuses" title={t.text('parts.statuses')}>
      <p className={TEXT}>{t.rich('statuses.intro')}</p>
      <ol aria-label={t.text('statuses.listLabel')} className="flex flex-col gap-3">
        {STATUSES.map((status) => (
          <li key={status} className="grid gap-1 text-sm/6 sm:grid-cols-[11rem_1fr] sm:gap-3">
            <span><StatusBadge status={status} size="sm" /></span>
            <span className="max-w-[72ch] text-pretty">{t.rich(`statuses.${status}`)}</span>
          </li>
        ))}
      </ol>
      <p className={TEXT}>{t.rich('statuses.worst')}</p>
      <HowItWorksRollupDiagram />
      <Block title={t.text('statuses.row.title')}>
        <p className={TEXT}>{t.rich('statuses.row.body')}</p>
      </Block>
    </Panel>
  );
}
