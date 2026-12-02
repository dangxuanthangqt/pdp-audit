import { GuideTargetLink } from '@/components/features/guide/guide-target-link';
import { Panel } from '@/components/features/shared/panel';
import { ruleFileJsonSchema } from '@/lib/rules/edit/rule-file-json-schema';
import { FieldTable } from './field-table';
import { fieldRows } from './field-rows';
import { Block, TEXT } from './rule-file-guide-layout';
import { guideRuleFileText } from './rule-file-guide-text';

/** A constraint the JSON Schema cannot say, as the file schema lists it (`x-rules`): the sentence the app shows for it. */
interface SchemaRule {
  readonly rule: string;
  readonly at: readonly string[];
  readonly sentenceKey: string;
}

/**
 * §2: the fields every profile has (the price method gets its own part), then the five constraints the JSON Schema cannot
 * express. Fields, types, enums and "required" are read from the schema; the sentences of the constraints are the ones the
 * app shows (ruleIssues.field.*), so they cannot differ from what a refused file says.
 */
export async function RuleFileProfileSection() {
  const t = await guideRuleFileText();
  const rules = ruleFileJsonSchema()['x-rules'] as readonly SchemaRule[];
  return (
    <Panel id="profile" title={t.text('parts.profile')}>
      <p className={TEXT}>{t.rich('profile.intro')}</p>
      <p className={TEXT}>{t.rich('table.pathNote')}</p>
      <Block title={t.text('profile.caption')}>
        <FieldTable caption={t.text('profile.caption')} rows={fieldRows('product-type')} />
      </Block>
      <div className="flex flex-col items-start gap-2">
        <p className={TEXT}>{t.rich('profile.sets')}</p>
        <GuideTargetLink to={{ href: '/rules/shared', section: 'rules', tab: 'shared' }} look="text" />
      </div>
      <Block title={t.text('constraints.title')}>
        <p className={TEXT}>{t.rich('constraints.intro')}</p>
        <ul className={`${TEXT} flex list-disc flex-col gap-1.5 pl-5`}>
          {rules.map((r) => (
            <li key={r.rule}>
              {t.app(r.sentenceKey)} <span lang="en" className="font-mono text-xs break-words text-muted-foreground">{r.at.join(', ')}</span>
            </li>
          ))}
        </ul>
      </Block>
    </Panel>
  );
}
