// The three rules files the import specs send, built at run time from what the app itself exports (GET /api/rules/export),
// so they are the real thing for this run's rules and no 100 KB file lives in the repo. Plus the way to put the rules
// back as they were (undo through the API) and the facts a spec reads from the run's database.

import type { APIRequestContext } from '@playwright/test';
import { expect } from './e2e-test';
import { queryAll, queryOne } from './test-database';

interface Entry {
  unit: string;
  kind: string;
  schema_version: number;
  value: Record<string, unknown>;
}
interface RulesFile {
  format: string;
  format_version: number;
  scope: 'full' | 'partial';
  units: Entry[];
  [key: string]: unknown;
}

export const CARD = 'product-types/lovepop-card';
/** A product type a full file can leave out without blocking (it only warns about the Odoo configurations it leaves unmatched). */
export const REMOVED_BY_FULL_FILE = 'product-types/lovepop-card-pack';

export async function exportedRules(request: APIRequestContext): Promise<RulesFile> {
  const res = await request.get('/api/rules/export');
  expect(res.status()).toBe(200);
  return (await res.json()) as RulesFile;
}

const text = (file: RulesFile): string => JSON.stringify(file);
const entry = (file: RulesFile, unit: string): Entry => {
  const found = file.units.find((u) => u.unit === unit);
  if (!found) throw new Error(`the exported rules have no unit ${unit}`);
  return found;
};

/** valid-partial: only Lovepop Card, its group changed (one unit changes, nothing is deleted). */
export async function validPartialFile(request: APIRequestContext): Promise<string> {
  const file = await exportedRules(request);
  const card = entry(file, CARD);
  card.value.group = card.value.group === 'floral' ? 'sized' : 'floral';
  return text({ ...file, scope: 'partial', units: [card] });
}

/** invalid-price: Lovepop Card with a group that is not one (a refused file, one error at a known place). */
export async function invalidFile(request: APIRequestContext): Promise<string> {
  const file = await exportedRules(request);
  const card = entry(file, CARD);
  card.value.group = 'cards';
  return text({ ...file, scope: 'partial', units: [card] });
}

/** full-removes-one: the whole export without one product type, scope full (that product type would be deleted). */
export async function fullRemovesOneFile(request: APIRequestContext): Promise<string> {
  const file = await exportedRules(request);
  entry(file, REMOVED_BY_FULL_FILE);
  return text({ ...file, scope: 'full', units: file.units.filter((u) => u.unit !== REMOVED_BY_FULL_FILE) });
}

/** The rules as the app has them now, as one string (to compare before and after a spec). */
export async function currentRulesText(request: APIRequestContext): Promise<string> {
  const file = await exportedRules(request);
  return JSON.stringify(file.units);
}

export interface ChangeSetRow {
  id: number;
  actor: string;
  source: string;
  reason: string | null;
  source_ref: string | null;
}
export const changeSets = (): ChangeSetRow[] => queryAll<ChangeSetRow>('SELECT id, actor, source, reason, source_ref FROM rule_change_sets ORDER BY id');
export const draftStatuses = (): { id: number; status: string; kind: string }[] => queryAll('SELECT id, status, kind FROM rule_drafts ORDER BY id');
export const countOf = (table: 'rule_change_sets' | 'rule_drafts'): number => queryOne<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)?.n ?? 0;

/** Put the rules back: undo a change set made by an import (the same API the History screen will use), as its own change set. */
export async function undoChangeSet(request: APIRequestContext, changeSetId: number): Promise<void> {
  const made = await request.post('/api/rules/drafts', { data: { undoOf: changeSetId } });
  const sent = await made.text();
  expect([200, 201], `undo of change set ${changeSetId}: ${sent}`).toContain(made.status());
  const { draftId } = JSON.parse(sent) as { draftId: number | null };
  expect(draftId, 'the undo must have something to undo').not.toBeNull();
  const applied = await request.post(`/api/rules/drafts/${draftId}/apply`, { data: { reason: 'e2e: put the rules back' } });
  expect(applied.status()).toBe(200);
}
