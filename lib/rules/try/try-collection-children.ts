// "Try" for shared/collection-children: which handles typed in the bubble lists are not a real collection of the scanned table.
// Read only. A bubble handle is read as the load reads it (lower case); a parent is looked up as typed.

import type { DbHandle } from '@/lib/db/client';
import { collectionsRefreshedAt, realCollectionHandles } from './try-collections-table';

export interface TryParent {
  parent: string;
  children: string[];
}
export interface ChildrenTryResult {
  unknownHandles: { parent: string; handle: string }[];
  unknownParents: string[];
  /** How many bubble handles were looked up. */
  checked: number;
  ok: boolean;
  collectionsRefreshedAt: string | null;
}

export function tryCollectionChildren(h: DbHandle, parents: readonly TryParent[]): ChildrenTryResult {
  const real = realCollectionHandles(h);
  const unknownParents = [...new Set(parents.map((p) => p.parent).filter((p) => !real.has(p)))];
  const unknownHandles = parents.flatMap((p) => p.children.filter((c) => !real.has(c.toLowerCase())).map((handle) => ({ parent: p.parent, handle })));
  return {
    unknownHandles, unknownParents, checked: parents.reduce((n, p) => n + p.children.length, 0),
    ok: unknownHandles.length === 0 && unknownParents.length === 0, collectionsRefreshedAt: collectionsRefreshedAt(h),
  };
}
