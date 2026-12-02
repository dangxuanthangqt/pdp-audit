import { Download } from 'lucide-react';
import { RULES_EXPORT_URL, RULES_SCHEMA_URL } from '@/components/features/rules-edit/rules-edit-routes';
import { Panel } from '@/components/features/shared/panel';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import { ExampleCodeBlock } from './example-code-block';
import { exampleDownloadName, exampleUrl, readExampleText, type ValidExample } from './rule-examples';
import { Block, TEXT } from './rule-file-guide-layout';
import { guideRuleFileText } from './rule-file-guide-text';

const LINK = cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'w-fit');

/**
 * §6: the four places to get a file: the two examples (static files of public/rule-examples), the current rules and the
 * schema (the two downloads the import screen already has). A download is a plain link, no script.
 */
export async function RuleFileDownloadsSection() {
  const t = await guideRuleFileText();
  const example = (name: ValidExample, key: 'minimal' | 'everyKind') => (
    <a href={exampleUrl(name)} download={exampleDownloadName(name)} className={LINK}>
      <Download aria-hidden="true" />
      {t.text(`downloads.${key}.action`)}
    </a>
  );
  return (
    <Panel id="downloads" title={t.text('parts.downloads')}>
      <p className={TEXT}>{t.rich('downloads.intro')}</p>
      <Block title={t.text('downloads.minimal.title')}>
        <p className={TEXT}>{t.rich('downloads.minimal.body')}</p>
        {example('minimal', 'minimal')}
      </Block>
      <Block title={t.text('downloads.everyKind.title')}>
        <p className={TEXT}>{t.rich('downloads.everyKind.body')}</p>
        {example('every-kind', 'everyKind')}
        <details>
          <summary className="inline-flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-foreground underline decoration-foreground/40 underline-offset-4 md:min-h-8">
            {t.text('mistakes.viewFile')}
          </summary>
          <div className="mt-2">
            <ExampleCodeBlock label={t.text('downloads.everyKind.label')} text={readExampleText('every-kind', '')} />
          </div>
        </details>
      </Block>
      <Block title={t.text('downloads.current.title')}>
        <p className={TEXT}>{t.rich('downloads.current.body')}</p>
        <a href={RULES_EXPORT_URL} download className={LINK}>
          <Download aria-hidden="true" />
          {t.app('rulesEdit.entry.export')}
        </a>
      </Block>
      <Block title={t.text('downloads.schema.title')}>
        <p className={TEXT}>{t.rich('downloads.schema.body')}</p>
        <a href={RULES_SCHEMA_URL} download className={LINK}>
          <Download aria-hidden="true" />
          {t.app('rulesEdit.entry.schema')}
        </a>
      </Block>
    </Panel>
  );
}
