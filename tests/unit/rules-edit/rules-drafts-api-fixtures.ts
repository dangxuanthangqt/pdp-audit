// Shared by the two files that call the routes app/api/rules/{drafts,export,schema} directly: an app database in a temp
// folder (PDP_DATA_DIR) that the first call fills from the seed, request builders (JSON and multipart as a browser
// sends them), and readers of the rules history.
import { afterEach } from 'vitest';
import { getDbHandle } from '@/lib/db/client';
import { tmpPathFixture } from '../../helpers/memory-db';
import { entryOf, realFileJson } from './rules-edit-fixtures';

const tmp = tmpPathFixture();
afterEach(() => {
  delete process.env.PDP_APP_USER;
});
export const BASE = 'http://127.0.0.1:3000';
export const ACTOR = 'api-test';
export const ctx = (p: Record<string, string> = {}) => ({ params: Promise.resolve(p) });
export const json = (url: string, body: unknown, headers: Record<string, string> = {}, method = 'POST') =>
  new Request(new URL(url, BASE), { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });
export const cardWith = (group: string) => {
  const card = entryOf(realFileJson(), 'product-types/lovepop-card');
  card.value.group = group;
  return card;
};
/** A multipart upload as a browser sends it: encoded, with its Content-Length (an in-process Request has none). */
export const multipart = async (file: File, extra: Record<string, string> = {}) => {
  const form = new FormData();
  form.set('file', file);
  const encoded = new Response(form);
  const bytes = await encoded.arrayBuffer();
  const headers = { 'content-type': encoded.headers.get('content-type')!, 'content-length': String(bytes.byteLength), ...extra };
  return new Request(new URL('/api/rules/drafts', BASE), { method: 'POST', body: bytes, headers });
};
export const upload = (name: string, content: string, type = 'application/json') => multipart(new File([content], name, { type }));
/** Calls to come write to a fresh data folder, as the actor `api-test` (without PDP_APP_USER the web actor is the machine user). */
export const setup = () => {
  process.env.PDP_DATA_DIR = tmp.tmpPath();
  process.env.PDP_APP_USER = ACTOR;
};
export const sets = () => getDbHandle().sqlite.prepare('select id, actor, source, reason, source_ref from rule_change_sets order by id').all();
export const body = async (res: Response) => (await res.json()) as Record<string, unknown> & Record<string, never>;
