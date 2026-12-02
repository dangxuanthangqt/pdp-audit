import { Panel } from '@/components/features/shared/panel';
import { MISTAKE_GROUPS } from './mistake-groups';
import { readExpectedMistakes } from './rule-examples';
import { Block, TEXT } from './rule-file-guide-layout';
import { RuleFileMistakeItem } from './rule-file-mistake-item';
import { guideRuleFileText } from './rule-file-guide-text';

/**
 * §5: the 15 common mistakes, each one a real file the app refuses. What the app says for it comes from
 * public/rule-examples/errors/expected.json, which tests/unit/rules-edit/rule-examples.test.ts checks against the real
 * import pipeline, so the page shows what a reader will really see.
 */
export async function RuleFileMistakesSection() {
  const t = await guideRuleFileText();
  const expected = readExpectedMistakes();
  return (
    <Panel id="mistakes" title={t.text('parts.mistakes')}>
      <p className={TEXT}>{t.rich('mistakes.intro')}</p>
      {MISTAKE_GROUPS.map((group) => (
        <Block key={group.id} title={t.text(`mistakes.group.${group.id}`)}>
          <ul className="flex flex-col gap-3">
            {group.names.map((name) => (
              <RuleFileMistakeItem key={name} name={name} issues={expected[name] ?? []} />
            ))}
          </ul>
        </Block>
      ))}
    </Panel>
  );
}
