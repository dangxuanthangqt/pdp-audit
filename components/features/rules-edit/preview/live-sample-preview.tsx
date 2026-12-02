'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { Button } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import { LiveSamplePreviewTable } from './live-sample-preview-table';
import { previewProducts } from './preview-rows-view';
import { useLiveSamplePreview, type LivePreview } from './use-live-sample-preview';

export interface LiveSamplePreviewProps {
  /** The unit the profile is saved under (null: no configuration yet, or its code is taken). */
  unit: string | null;
  value: unknown;
  baseVersion: number;
}

/** The sentence of a state without a result to show ('done' always has one; the fallback keeps the map total). */
const NO_RESULT_KEY = { idle: 'idle', issues: 'issues', offline: 'offline', conflict: 'conflict', done: 'offline', running: 'running' } as const;

const Spinner = () =><Loader2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" />;

/**
 * The one status line. While a new answer runs it keeps the last result (with a spinner), so its text, and what a screen
 * reader is told, changes only when the result changes, not at every keystroke.
 */
function StatusLine({ preview, changed }: { preview: LivePreview; changed: number }) {
  const t = useTranslations('rulesPreview.status');
  const { status, answer } = preview;
  const busy = status === 'running';
  if (answer && (status === 'done' || busy)) {
    const counts = { sampledShown: formatInteger(answer.sampled), totalShown: formatInteger(answer.total) };
    const text = answer.total === 0 ? t('empty') : changed === 0 ? t('none', counts) : t('some', { ...counts, changed, changedShown: formatInteger(changed) });
    return <span className="flex items-start gap-2 font-medium text-foreground">{busy ? <Spinner /> : null}{text}</span>;
  }
  if (busy) return <span className="flex items-start gap-2 text-muted-foreground"><Spinner />{t('running')}</span>;
  return <span className="text-muted-foreground">{t(NO_RESULT_KEY[status])}</span>;
}

/**
 * "Try on real products" on the profile form: while the profile is typed, the checks of a few real products of its
 * configuration under the rules as they are and under the typed value (POST /api/rules/preview, nothing stored). The last
 * table stays while the next answer runs; a row that changes is tinted and says "Changed".
 */
export function LiveSamplePreview({ unit, value, baseVersion }: LiveSamplePreviewProps) {
  const t = useTranslations('rulesPreview');
  const preview = useLiveSamplePreview({ unit, value, baseVersion });
  const products = useMemo(() => (preview.answer ? previewProducts(preview.answer) : []), [preview.answer]);
  const changed = products.filter((p) => p.changed).length;
  const showTable = products.length > 0 && (preview.status === 'done' || preview.status === 'running');
  return (
    <Panel title={t('title')} id="live-sample-preview">
      <p className="text-sm text-pretty text-muted-foreground">{t('intro')}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <p role="status" aria-live="polite" className="min-h-6">
          <StatusLine preview={preview} changed={changed} />
        </p>
        {preview.status === 'offline' ? <Button variant="secondary" size="sm" onClick={preview.retry}>{t('retry')}</Button> : null}
      </div>
      {showTable ? (
        <div className={cn('flex flex-col gap-2', preview.status === 'running' && 'opacity-70')}>
          <LiveSamplePreviewTable products={products} />
          <p className="text-xs text-pretty text-muted-foreground">{t('basis')}</p>
        </div>
      ) : null}
    </Panel>
  );
}
