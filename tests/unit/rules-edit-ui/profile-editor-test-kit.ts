// Shared by the profile editor tests: a real seed profile as the starting value, the server stubbed at fetch (the real routes
// are covered by profile-api-contract.test.ts), the answers of a check, and small readers of what the form sent. Not a test file.
import { createElement as h } from 'react';
import { vi } from 'vitest';
import { ProfileEditor, type ProfileEditorProps } from '@/components/features/rules-edit/profile/profile-editor';
import type { FieldInfo } from '@/components/features/rules-edit/profile/profile-field-info';
import type { CheckResult, DraftState, IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { renderUi } from '../ui/helpers';

export const seedProfiles = (): ProductType[] => {
  const read = readRulesSeed();
  if ('issues' in read) throw new Error('seed unreadable');
  return read.data.productTypes;
};
export const profileOf = (configuration: string): ProductType => structuredClone(seedProfiles().find((p) => p.configuration === configuration)!);

export const INFO: FieldInfo[] = formFieldDescriptors('product-type').map(({ path, required, enum: values }) => ({ path, required, ...(values && { enum: [...values] }) }));

export function propsFor(start: ProductType | null, over: Partial<ProfileEditorProps> = {}): ProfileEditorProps {
  const existing = seedProfiles().map((p) => ({ slug: productTypeSlug(p.configuration), configuration: p.configuration }));
  return {
    mode: start && !over.mode ? 'edit' : 'new', initialValue: start, originalSlug: start && !over.mode ? productTypeSlug(start.configuration) : null, duplicateOf: null,
    baseVersion: 3, existing, patternSets: ['pack', 'sentiment', 'bundle'], info: INFO, actor: 'dang', today: '2026-12-02', ...over,
  };
}
export const showEditor = (props: ProfileEditorProps) => renderUi(h(ProfileEditor, props));

export const issue = (unit: string, path: string, over: Partial<IssueView> = {}): IssueView => ({
  code: 'UNIT_SCHEMA_INVALID', severity: 'error', unit, path, sentence: { key: 'ruleIssues.field.priceToken', params: {} },
  location: { display: `${unit} › ${path}`, filePointer: null, technical: `${unit} › ${path}: expected a price` }, ...over,
});
export const answer = (over: Partial<CheckResult> = {}): CheckResult => ({ draftId: null, canApply: true, nothingChanged: false, blocking: [], warnings: [], diff: [], rulesVersion: 3, ...over });
export const stored = (unit: string, over: Partial<CheckResult> = {}): CheckResult =>
  answer({ draftId: 9, diff: [{ unit, kind: 'product-type', change: 'changed', leaves: [{ path: 'group', old: 'card', new: 'floral' }] }], ...over });
export const DONE: DraftState = { draft: { id: 9, status: 'open' }, now: { stale: false }, impact: { status: 'done', summary: { products: 40, changedProducts: 0, transitions: [], byArea: { price: 0, name: 0, desc: 0 }, doneAffected: 0, ms: 5 } } };

export interface Call {
  method: string;
  url: string;
  body: { unit?: string; value?: unknown; baseVersion?: number; check?: boolean; reason?: string } | null;
}
export const calls: Call[] = [];

interface Script {
  /** Answer of a check (`check: true`); a function sees what was sent. */
  check?: (body: Call['body']) => [number, unknown] | CheckResult;
  /** Answer of the real post. */
  post?: (body: Call['body']) => [number, unknown] | CheckResult;
  apply?: [number, unknown];
  state?: DraftState;
  rules?: unknown;
}

/** Stub fetch with the draft routes. Every call is kept in `calls`. */
export function serve(script: Script = {}): void {
  calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Call['body']) : null;
    const reply = (r: [number, unknown] | CheckResult) => (Array.isArray(r) ? new Response(JSON.stringify(r[1]), { status: r[0], headers: { 'content-type': 'application/json' } }) : new Response(JSON.stringify(r), { status: r.draftId === null ? 200 : 201, headers: { 'content-type': 'application/json' } }));
    // The live preview block (its own tests: tests/unit/rules-preview): answered, not counted with the draft calls.
    if (url === '/api/rules/preview') return reply([200, { rows: [], sampled: 0, total: 0, done: [] }]);
    calls.push({ method, url, body });
    if (url === '/api/rules') return reply([200, script.rules ?? { rules: { version: '4', lastChange: { id: 12, source: 'import', at: '2026-12-02 09:30:00' }, issues: [] } }]);
    if (url.endsWith('/apply')) return reply(script.apply ?? [200, { changeSetId: 13, rulesVersion: 4, backup: null }]);
    if (method === 'DELETE') return reply([200, { ok: true }]);
    if (method === 'POST') return reply((body?.check ? script.check?.(body) : script.post?.(body)) ?? answer());
    return reply([200, script.state ?? DONE]);
  }));
}
export const sent = (method: string, suffix = ''): Call[] => calls.filter((c) => c.method === method && c.url.endsWith(suffix));
export const posts = (): Call[] => calls.filter((c) => c.method === 'POST' && c.url === '/api/rules/drafts');
export const reviews = (): Call[] => posts().filter((c) => !c.body?.check);
export const checks = (): Call[] => posts().filter((c) => c.body?.check);
