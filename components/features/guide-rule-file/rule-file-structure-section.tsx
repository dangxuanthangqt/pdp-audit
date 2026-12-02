import { Panel } from '@/components/features/shared/panel';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import { ExampleCodeBlock } from './example-code-block';
import { readExampleText } from './rule-examples';
import { Block, Callout, TEXT } from './rule-file-guide-layout';
import { guideRuleFileText } from './rule-file-guide-text';

/**
 * §1: what a rules file looks like. The smallest example file is shown as it is written (the same file the page offers for
 * download), then the header, the units, what `scope` replaces, the order of lists, `decision`, and the one warning: an
 * example file adds real profiles to the real rules.
 */
export async function RuleFileStructureSection() {
  const t = await guideRuleFileText();
  const shared = String(SHARED_UNIT_NAMES.length);
  return (
    <Panel id="structure" title={t.text('parts.structure')}>
      <p className={TEXT}>{t.rich('structure.intro')}</p>
      <ExampleCodeBlock label={t.text('structure.codeLabel')} text={readExampleText('minimal', '')} fit />
      <Block title={t.text('structure.header.title')}>
        <p className={TEXT}>{t.rich('structure.header.body')}</p>
      </Block>
      <Block title={t.text('structure.units.title')}>
        <p className={TEXT}>{t.rich('structure.units.body')}</p>
        <p className={TEXT}>{t.rich('structure.units.names')}</p>
      </Block>
      <Block title={t.text('structure.scope.title')}>
        <p className={TEXT}>{t.rich('structure.scope.intro')}</p>
        <ul className={`${TEXT} flex list-disc flex-col gap-1.5 pl-5`}>
          <li>{t.rich('structure.scope.partial')}</li>
          <li>{t.rich('structure.scope.full', { shared })}</li>
        </ul>
        <p className={TEXT}>{t.rich('structure.scope.advice')}</p>
      </Block>
      <Block title={t.text('structure.order.title')}>
        <p className={TEXT}>{t.rich('structure.order.matters')}</p>
        <p className={TEXT}>{t.rich('structure.order.free')}</p>
      </Block>
      <Block title={t.text('structure.decision.title')}>
        <p className={TEXT}>{t.rich('structure.decision.body')}</p>
      </Block>
      <Callout title={t.text('structure.warning.title')}>{t.rich('structure.warning.body')}</Callout>
    </Panel>
  );
}
