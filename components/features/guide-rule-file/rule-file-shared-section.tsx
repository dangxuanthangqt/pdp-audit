import { Panel } from '@/components/features/shared/panel';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import { FieldTable } from './field-table';
import { fieldRows } from './field-rows';
import { Block, TEXT } from './rule-file-guide-layout';
import { codeName, guideRuleFileText } from './rule-file-guide-text';

/**
 * §4: the 8 shared groups, one table each, under the name the Rules page gives the group. The page reads no database: the
 * names of the pattern sets that exist are on /rules/shared, which the profile part points to.
 */
export async function RuleFileSharedSection() {
  const t = await guideRuleFileText();
  return (
    <Panel id="shared" title={t.text('parts.shared')}>
      <p className={TEXT}>{t.rich('shared.intro')}</p>
      {SHARED_UNIT_NAMES.map((name) => {
        const group = t.app(`rules.labels.sharedUnit.${name}`);
        return (
          <Block key={name} title={<>{group} · {codeName(`shared/${name}`)}</>}>
            <p className={TEXT}>{t.rich(`shared.units.${name}`)}</p>
            <FieldTable caption={t.text('shared.caption', { group })} rows={fieldRows(name)} />
          </Block>
        );
      })}
    </Panel>
  );
}
