import { Download } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import { cn } from '@/lib/ui/cn';
import { ExampleCodeBlock } from './example-code-block';
import { exampleDownloadName, mistakeUrl, readExampleText, type ExpectedIssue } from './rule-examples';
import { TEXT } from './rule-file-guide-layout';
import { codeName, guideRuleFileText } from './rule-file-guide-text';

/** The sentence key of every mistake the app answers with one general sentence (see `mistakes.sameSentence`). */
const GENERAL_SENTENCE = 'ruleIssues.RULE_FILE_INVALID';
const LABEL = 'text-xs font-medium text-muted-foreground';

/** The technical line of the app is one line; the JSON parser's own words may span several, so the guide shows them as one. */
const oneLine = (line: string) => line.replace(/\s+/g, ' ');

/** Each different sentence once, in the order the app raises them (a file with 8 alike mistakes shows its sentence once). */
function distinctSentences(issues: readonly ExpectedIssue[]): ExpectedIssue[] {
  const seen = new Set<string>();
  return issues.filter((i) => {
    const id = `${i.sentenceKey}|${JSON.stringify(i.params)}`;
    return seen.has(id) ? false : Boolean(seen.add(id));
  });
}

/**
 * One common mistake: its name, the sentence the app shows (the real message key and values of the example file, in the
 * reader's language), the technical lines under it, how to fix it, the file itself (folded) and a link to download it.
 */
export async function RuleFileMistakeItem({ name, issues }: { name: string; issues: readonly ExpectedIssue[] }) {
  const t = await guideRuleFileText();
  const title = t.text(`mistakes.item.${name}.name`);
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-3 sm:p-4">
      <h4 className="text-sm font-semibold text-wrap text-heading">{title}</h4>
      <div className="flex flex-col gap-1">
        <p className={LABEL}>{t.text('mistakes.sentence')}</p>
        {distinctSentences(issues).map((i) => (
          <p key={`${i.sentenceKey}${JSON.stringify(i.params)}`} className={cn(TEXT, 'text-foreground')}>{t.app(i.sentenceKey, i.params as Record<string, string>)}</p>
        ))}
        {issues.some((i) => i.sentenceKey === GENERAL_SENTENCE) ? <p className="max-w-[72ch] text-xs text-pretty text-muted-foreground">{t.text('mistakes.sameSentence')}</p> : null}
      </div>
      <div className="flex flex-col gap-1">
        <p className={LABEL}>{t.text('mistakes.technical')}</p>
        <ul className="flex flex-col gap-1">
          {issues.map((i) => (
            <li key={`${i.unit}|${i.path}|${i.technical}`} lang="en" className="font-mono text-xs wrap-anywhere text-muted-foreground">{oneLine(i.technical)}</li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1">
        <p className={LABEL}>{t.text('mistakes.fix')}</p>
        <p className={TEXT}>{t.rich(`mistakes.item.${name}.fix`, { shared: String(SHARED_UNIT_NAMES.length) })}</p>
      </div>
      <details className="group">
        <summary aria-label={t.text('mistakes.viewFileLabel', { name: title })} className="inline-flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-foreground underline decoration-foreground/40 underline-offset-4 md:min-h-8">
          {t.text('mistakes.viewFile')}
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <p lang="en" className="text-xs text-muted-foreground">{codeName(`errors/${name}.json`)}</p>
          <ExampleCodeBlock label={t.text('mistakes.fileLabel', { name: title })} text={readExampleText(name, 'errors')} />
        </div>
      </details>
      <a href={mistakeUrl(name)} download={exampleDownloadName(`mistake-${name}`)} aria-label={t.text('mistakes.downloadLabel', { name: title })} className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'w-fit')}>
        <Download aria-hidden="true" />
        {t.text('mistakes.download')}
      </a>
    </li>
  );
}
