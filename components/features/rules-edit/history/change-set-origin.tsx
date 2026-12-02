import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { historyFilterHref } from '@/components/features/rules-reports/rule-links';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { readSourceRef } from '@/lib/views/rule-history-source-ref';

const MONO = 'font-mono text-xs wrap-anywhere';
const en = (chunks: ReactNode) => <span lang="en" className={MONO}>{chunks}</span>;

/** The small lines under a change set's source: the file imported, the set an undo reverses, and who undid this one. */
export function ChangeSetOrigin({ sourceRef, undoneBy }: { sourceRef: string | null; undoneBy: number | null }) {
  const t = useTranslations('rules.history.origin');
  const ref = readSourceRef(sourceRef);
  if (!ref && undoneBy === null) return null;
  return (
    <span className="mt-1 flex min-w-0 flex-col items-start gap-1 text-xs text-muted-foreground">
      {ref?.kind === 'file' ? <span className="wrap-anywhere">{t.rich('file', { name: ref.name, hash: ref.hash, en })}</span> : null}
      {ref?.kind === 'hash' ? <span className="wrap-anywhere">{t.rich('hash', { hash: ref.hash, en })}</span> : null}
      {ref?.kind === 'raw' ? <span lang="en" className={MONO}>{ref.text}</span> : null}
      {ref?.kind === 'undo' ? (
        <Link href={historyFilterHref({ set: ref.of })} scroll={false} className={LINK_CHIP}>{t('undoOf', { id: String(ref.of) })}</Link>
      ) : null}
      {undoneBy !== null ? (
        <Link href={historyFilterHref({ set: undoneBy })} scroll={false} className={LINK_CHIP}>{t('undoneBy', { id: String(undoneBy) })}</Link>
      ) : null}
    </span>
  );
}
