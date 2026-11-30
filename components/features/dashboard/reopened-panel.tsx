import { History } from 'lucide-react';
import Link from 'next/link';
import { Panel } from '@/components/features/shared/panel';
import { formatDay } from '@/components/features/shared/format';
import type { Dashboard } from '@/lib/views/types';

/** Products marked Done whose page changed afterwards: they are open again and show what changed. */
export function ReopenedPanel({ items }: { items: Dashboard['reopened'] }) {
  if (!items.length) return null;
  return (
    <Panel title="Done bị mở lại vì site đổi" hint={`${items.length} sản phẩm`} id="reopened">
      <ul className="flex flex-col gap-2">
        {items.map((r) => (
          <li key={r.key} className="flex items-start gap-2 rounded-control bg-status-manual-bg px-3 py-2 text-sm text-status-manual">
            <History aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              {r.handle ? <Link href={`/products/${encodeURIComponent(r.handle)}`} className="underline">{r.title ?? r.key}</Link> : (r.title ?? r.key)}
              {' · '}
              <span>mở lại {formatDay(r.reopened_at)}: </span>
              <span lang="en">{r.reopen_diff.join('; ')}</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
