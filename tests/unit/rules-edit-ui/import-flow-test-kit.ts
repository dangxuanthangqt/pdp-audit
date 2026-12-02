// Shared by the import-flow tests: the server stubbed at fetch (the real routes are covered by draft-api-contract.test.ts),
// the answers of a check, and small readers of what the screen sent. Not a test file.
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { vi } from 'vitest';
import { ImportFlow } from '@/components/features/rules-edit/import/import-flow';
import type { CheckResult, DraftState, IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { renderUi } from '../ui/helpers';

export const issue = (unit: string, path: string): IssueView => ({
  code: 'UNIT_SCHEMA_INVALID', severity: 'error', unit, path, sentence: { key: 'ruleIssues.zod.required', params: {} },
  location: { display: `${unit} › ${path}`, filePointer: 'units[0].value.price', technical: `${unit} › ${path}: Invalid input` },
});
export const unit = (name: string, change: 'added' | 'changed' | 'removed') => ({ unit: name, kind: 'product-type', change, leaves: [{ path: 'group', old: 'card', new: 'floral' }] });
export const checked = (over: Partial<CheckResult> = {}): CheckResult => ({
  draftId: 7, canApply: true, nothingChanged: false, blocking: [], warnings: [], diff: [unit('product-types/lovepop-card', 'changed')], rulesVersion: 3,
  file: { fileName: 'rules.json', scope: 'partial', rulesVersion: 3, sha256: 'a'.repeat(64) }, ...over,
});
export const state = (impact: DraftState['impact']): DraftState => ({ draft: { id: 7, status: 'open' }, now: { stale: false }, impact });
export const DONE = state({ status: 'done', summary: { products: 40, changedProducts: 0, transitions: [], byArea: { price: 0, name: 0, desc: 0 }, doneAffected: 0, ms: 5 } });

export interface Route {
  post?: [number, unknown];
  get?: DraftState;
  apply?: [number, unknown];
  /** The DELETE of a draft answers this (default 200). */
  del?: [number, unknown];
}
export interface Call {
  method: string;
  url: string;
  body: unknown;
  init: RequestInit;
}
export const calls: Call[] = [];

/** Stub fetch with the routes of the draft API; every call is kept in `calls`. */
export function serve(route: Route): void {
  calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ method, url, body: init.body, init });
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (url.endsWith('/apply')) return reply(...(route.apply ?? [200, { changeSetId: 12, rulesVersion: 4, backup: 'before-rules-change.db' }]));
    if (method === 'DELETE') return reply(...(route.del ?? [200, { ok: true }]));
    if (method === 'POST') return reply(...(route.post ?? [201, checked()]));
    return reply(200, route.get ?? DONE);
  }));
}
export const sent = (method: string, suffix = ''): Call[] => calls.filter((c) => c.method === method && c.url.endsWith(suffix));

export const rulesFile = (name = 'rules.json'): File => new File(['{"format":"x"}'], name, { type: 'application/json' });
export const fileInput = (): HTMLInputElement => screen.getByLabelText('Tệp quy tắc .json') as HTMLInputElement;
export const NO_CHANGE_TEXT = 'Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).';

/** Walk to the review step: choose a file, check it, wait for the line "N units changed". */
export async function reviewing(route: Route = {}) {
  serve({ get: DONE, ...route });
  const user = userEvent.setup();
  renderUi(h(ImportFlow));
  await user.upload(fileInput(), rulesFile());
  await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }));
  await screen.findByText(/^Đã kiểm tra: \d+ đơn vị đổi\.$/);
  return user;
}
