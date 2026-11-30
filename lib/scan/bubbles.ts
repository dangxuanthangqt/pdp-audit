// Bubble sub-collections of a collection page (Python `data.py` "bubble sub-collections": _store_children,
// apply_manual_children, refresh_children, mark_children_on_site, children_of, parents_of). Vi 2026-11-27: audit
// every bubble of an active page. What the page shows wins over the manual list in config/collection_children.yaml.

import fs from 'node:fs';
import path from 'node:path';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { DbHandle } from '@/lib/db/client';
import { getProjectRoot } from '@/lib/db/paths';
import { collectionChildren, collections } from '@/lib/db/schema/catalog';
import { nowIso } from '@/lib/db/time';
import { parseCollectionBubbles } from '@/lib/fetch/html-parse';
import { FetchError, RateLimited } from '@/lib/fetch/http-errors';
import { loadCollectionChildren, RULE_FILES } from '@/lib/rules/rule-sets';
import type { Writer } from './meta';

export interface ChildLink {
  parent: string;
  child: string;
  position: number;
  label: string | null;
  source: 'page' | 'manual';
  refreshed_at: string | null;
}

type Children = readonly (readonly [handle: string, label: string])[];

function storeChildren(tx: Writer, parent: string, children: Children, source: 'page' | 'manual'): void {
  const now = nowIso();
  tx.delete(collectionChildren).where(eq(collectionChildren.parent, parent)).run();
  children.forEach(([child, label], position) => {
    tx.insert(collectionChildren).values({ parent, child, position, label, source, refreshedAt: now }).run();
  });
  for (const [child, label] of children) {
    tx.insert(collections).values({ handle: child, title: label }).onConflictDoNothing({ target: collections.handle }).run();
  }
}

const hasSource = (h: DbHandle, parent: string, source: 'page' | 'manual'): boolean =>
  h.db.select({ p: collectionChildren.parent }).from(collectionChildren)
    .where(and(eq(collectionChildren.parent, parent), eq(collectionChildren.source, source))).limit(1).get() !== undefined;

/**
 * The manual bubble file: env PDP_COLLECTION_CHILDREN_FILE, else config/collection_children.yaml. The env override is
 * what Python's tests do with `monkeypatch(data, "CHILDREN_FILE", ...)` (conftest no_real_bubble_file): a test setup
 * points it at a missing file so no test reads the real list.
 */
export const childrenFile = (): string => process.env.PDP_COLLECTION_CHILDREN_FILE?.trim() || RULE_FILES.collectionChildren;

/** Load the manual lists for parents whose page was never read (source 'page' wins). Returns how many were applied. */
export function applyManualChildren(h: DbHandle, file: string = childrenFile()): number {
  if (!fs.existsSync(path.resolve(getProjectRoot(), file))) return 0;
  let n = 0;
  for (const [parent, items] of Object.entries(loadCollectionChildren(file))) {
    if (hasSource(h, parent, 'page')) continue;
    const children = (items ?? []).map((i) => [i.handle.toLowerCase(), i.label || i.handle] as const);
    h.db.transaction((tx) => storeChildren(tx, parent, children, 'manual'));
    n += 1;
  }
  return n;
}

/** A bubble on an active collection page is active too (Vi 2026-11-27: Christmas → Funny). */
export function markChildrenOnSite(h: DbHandle): void {
  const parent = alias(collections, 'p');
  const activeChildren = h.db.select({ child: collectionChildren.child }).from(collectionChildren)
    .innerJoin(parent, eq(parent.handle, collectionChildren.parent)).where(eq(parent.onSite, true));
  h.db.update(collections).set({ onSite: true }).where(inArray(collections.handle, activeChildren)).run();
}

/**
 * Read the bubble links of one collection page and store them (replacing any manual list). Returns them, or null when
 * the page could not be read (the stored list is kept). RateLimited stops the caller's job.
 */
export async function refreshChildren(
  h: DbHandle, sf: { collectionPageHtml(handle: string): Promise<string> }, parent: string,
): Promise<[string, string][] | null> {
  let children: [string, string][];
  try {
    children = parseCollectionBubbles(await sf.collectionPageHtml(parent), parent);
  } catch (e) {
    if (e instanceof RateLimited || !(e instanceof FetchError)) throw e;
    return null;
  }
  if (!children.length && hasSource(h, parent, 'manual')) return []; // no bubbles shown but Vi listed some: keep her list
  h.db.transaction((tx) => storeChildren(tx, parent, children, 'page'));
  markChildrenOnSite(h);
  return children;
}

export function childrenOf(h: DbHandle, parent: string): ChildLink[] {
  return h.db.select().from(collectionChildren).where(eq(collectionChildren.parent, parent))
    .orderBy(asc(collectionChildren.position)).all()
    .map((r) => ({ parent: r.parent, child: r.child, position: r.position, label: r.label,
      source: r.source === 'page' ? 'page' : 'manual', refreshed_at: r.refreshedAt }));
}

/** child handle -> [(parent handle, bubble label)]. */
export function parentsOf(h: DbHandle): Record<string, [parent: string, label: string | null][]> {
  const out: Record<string, [string, string | null][]> = {};
  const rows = h.db.select({ parent: collectionChildren.parent, child: collectionChildren.child, label: collectionChildren.label })
    .from(collectionChildren).orderBy(asc(collectionChildren.parent), asc(collectionChildren.position)).all();
  for (const r of rows) (out[r.child] ??= []).push([r.parent, r.label]);
  return out;
}
