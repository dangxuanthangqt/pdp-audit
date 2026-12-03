import { GuideTargetLink } from '@/components/features/guide/guide-target-link';
import { Block, TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { Panel } from '@/components/features/shared/panel';
import { howItWorksText } from './how-it-works-guide-text';

/** The three sources, in the order the app consults them: what is shown, what the product is, what it should be. */
const SOURCES = ['web', 'odoo', 'rules'] as const;

/** §1: where the data comes from, how the site and Odoo are joined, and why the product type is never read from the title. */
export async function HowItWorksSourcesSection() {
  const t = await howItWorksText();
  return (
    <Panel id="sources" title={t.text('parts.sources')}>
      <p className={TEXT}>{t.rich('sources.intro')}</p>
      <ul className="grid gap-3 md:grid-cols-3">
        {SOURCES.map((source) => (
          <li key={source} className="flex flex-col gap-1 rounded-2xl border border-border p-4 text-sm/6">
            <span className="font-semibold text-heading">{t.text(`sources.${source}.title`)}</span>
            <span className="text-muted-foreground">{t.text(`sources.${source}.role`)}</span>
            <span className="mt-1 text-pretty">{t.text(`sources.${source}.body`)}</span>
          </li>
        ))}
      </ul>
      <Block title={t.text('sources.match.title')}>
        <p className={TEXT}>{t.rich('sources.match.body')}</p>
      </Block>
      <Block title={t.text('sources.typeFromOdoo.title')}>
        <p className={TEXT}>{t.rich('sources.typeFromOdoo.body')}</p>
      </Block>
      <GuideTargetLink to={{ href: '/rules', section: 'rules' }} />
    </Panel>
  );
}
