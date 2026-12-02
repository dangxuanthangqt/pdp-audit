// "Try" for one occasion of shared/seasons: which collections its keywords claim, and which other occasions claim the same ones.
// It asks the real `seasonalCollections` (the function of the season page), so the answer is the list the page shows once the
// rules are applied. Read only.

import type { DbHandle } from '@/lib/db/client';
import { seasonalCollections } from '@/lib/season/seasons';
import { collectionsRefreshedAt } from './try-collections-table';

/** How many collections the answer lists; the count is of all of them. */
export const MAX_SHOWN_COLLECTIONS = 50;

export interface TryOccasion {
  keywords: string[];
  exclude_keywords: string[];
}
export interface TryOtherOccasion extends TryOccasion {
  /** The occasion's name; empty while it is not typed yet. */
  name: string;
}
export interface SeasonTryResult {
  matched: { handle: string; title: string }[];
  total: number;
  /** For the listed collections that another occasion claims too: handle → the names of those occasions. */
  alsoClaimedBy: Record<string, string[]>;
  collectionsRefreshedAt: string | null;
}

export function trySeasonOccasion(h: DbHandle, occasion: TryOccasion, others: readonly TryOtherOccasion[]): SeasonTryResult {
  const found = seasonalCollections(h, occasion);
  const matched = found.slice(0, MAX_SHOWN_COLLECTIONS).map((c) => ({ handle: c.handle, title: c.title ?? c.handle }));
  const alsoClaimedBy: Record<string, string[]> = {};
  for (const other of others) {
    const claimed = new Set(seasonalCollections(h, other).map((c) => c.handle));
    for (const { handle } of matched) if (claimed.has(handle)) (alsoClaimedBy[handle] ??= []).push(other.name);
  }
  return { matched, total: found.length, alsoClaimedBy, collectionsRefreshedAt: collectionsRefreshedAt(h) };
}
