import { AlertTriangle, DatabaseZap } from 'lucide-react';
import { notFound as nextNotFound } from 'next/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import type { Problem } from './load-result';

/**
 * Body of a page whose data did not load. `not_found` becomes the framework 404; the other states are shown in words
 * with the reason, never as an empty table that looks like "no data".
 */
export function LoadProblem({ problem }: { problem: Problem }) {
  if (problem.state === 'not_found') nextNotFound();
  if (problem.state === 'unavailable') {
    return <EmptyState icon={DatabaseZap} title="Chưa có dữ liệu để hiển thị" description={problem.reason} />;
  }
  return <EmptyState icon={AlertTriangle} title="Không đọc được dữ liệu" description={problem.state === 'error' ? problem.message : undefined} />;
}
