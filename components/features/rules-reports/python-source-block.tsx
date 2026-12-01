import { useTranslations } from 'next-intl';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import type { Loaded } from '@/components/features/shared/load-result';
import { formatInteger } from '@/i18n/format-integer';
import type { RuleFileView } from './load-rules';
import { RulesViewer } from './rules-viewer';

/** "File quy tắc gốc (chỉ xem)": the 9 Python copies the rules are imported from, until the cutover. */
export function PythonSourceBlock({ sources }: { sources: Loaded<RuleFileView[]> }) {
  const t = useTranslations('rules.sourceFiles');
  return (
    <Panel id="source-files" title={t('title')} hint={sources.state === 'ok' ? t('hint', { n: sources.data.length, shown: formatInteger(sources.data.length) }) : undefined}>
      {sources.state === 'ok' ? <RulesViewer files={sources.data} /> : <LoadProblem problem={sources} />}
    </Panel>
  );
}
