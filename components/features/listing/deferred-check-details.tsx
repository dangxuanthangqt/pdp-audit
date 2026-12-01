'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { ApiError, apiGet } from '@/components/features/shared/api-client';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { cn } from '@/lib/ui/cn';
import { CheckDetailsBody, IN_ROW_HOVER, SUMMARY, SUMMARY_CHEVRON } from './check-details';

const ProductRows = z.object({
  rows: z.array(z.object({ item: z.string(), basis: z.array(z.string()), detail: z.record(z.string(), z.unknown()) })),
});
type Loaded = z.infer<typeof ProductRows>['rows'][number];

type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'loaded'; row: Loaded | null };

/**
 * "Chi tiết" of a listing row whose detail the page left out (`detail_deferred`, the image check): the first time it is
 * opened, the detail is read from GET /api/products/<handle>. A failed read says why and offers to try again.
 */
export function DeferredCheckDetails({ handle, item }: { handle: string; item: string }) {
  const t = useTranslations('listing');
  const errorText = useErrorText();
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function load() {
    setState({ kind: 'loading' });
    try {
      const parsed = ProductRows.safeParse(await apiGet(`/api/products/${encodeURIComponent(handle)}`));
      if (!parsed.success) throw new ApiError(t('deferred.badAnswer'), 200, null);
      setState({ kind: 'loaded', row: parsed.data.rows.find((r) => r.item === item) ?? null });
    } catch (error) {
      setState({ kind: 'error', message: errorText(error) ?? t('deferred.unknownError') });
    }
  }

  return (
    <details className="text-xs" onToggle={(e) => { if (e.currentTarget.open && state.kind === 'idle') void load(); }}>
      <summary className={cn(SUMMARY, IN_ROW_HOVER)}>
        <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
        {t('check.details')}
      </summary>
      {state.kind === 'loading' ? <p role="status" className="mt-1.5 text-muted-foreground">{t('deferred.loading')}</p> : null}
      {state.kind === 'error' ? (
        <div role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-status-fail">
          {t('deferred.failed', { error: state.message })}
          <Button variant="secondary" size="sm" className="not-disabled:not-aria-busy:hover:bg-foreground/8" onClick={() => void load()}>{t('deferred.retry')}</Button>
        </div>
      ) : null}
      {state.kind === 'loaded' ? (state.row ? <CheckDetailsBody row={state.row} /> : <p className="mt-1.5 text-muted-foreground">{t('deferred.gone')}</p>) : null}
    </details>
  );
}
