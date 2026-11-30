// Read-then-write transactions take the write lock up front (W7: BEGIN IMMEDIATE). With a deferred BEGIN, a worker
// commit that lands between the transaction's first read and its first write makes SQLite answer SQLITE_BUSY_SNAPSHOT
// at once (busy_timeout cannot help), so the user's review / Done / re-open would fail with a 500. The tests run that
// interleaving deterministically: right after the transaction's first read, a second connection tries to commit.
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { getDbHandle, type DbHandle } from '@/lib/db/client';
import { POST as bulkPost } from '@/app/api/reviews/bulk/route';
import { POST as doneAllPass } from '@/app/api/collections/[handle]/done-all-pass/route';
import { POST as signoffsPost } from '@/app/api/signoffs/route';
import { checkCollection } from '@/lib/scan/check-collection';
import { productRow } from '@/lib/scan/product-store';
import { markDone } from '@/lib/signoff/done';
import { reopenChanged } from '@/lib/signoff/reopen';
import { reviewMap, setReview } from '@/lib/signoff/reviews';
import { seedWeb } from '../../helpers/builders';
import { scalar, tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();

async function appDb(): Promise<{ h: DbHandle; file: string }> {
  const file = tmp.useAppDb();
  const h = getDbHandle();
  seedWeb(h);
  await checkCollection(h, 'xmas');
  return { h, file };
}

/**
 * After the first read whose SQL matches `table`, another connection tries to commit a write. Returns what that
 * writer saw: 'committed' (no lock was held: the transaction was deferred) or 'busy' (the write lock was held).
 */
function writerAfterFirstRead(h: DbHandle, file: string, table: string) {
  const other = new Database(file, { timeout: 50 });
  const seen: { writer: 'committed' | 'busy' | null } = { writer: null };
  const prepare = h.sqlite.prepare.bind(h.sqlite);
  const wrap = (fn: (...a: unknown[]) => unknown) => (...a: unknown[]) => {
    const out = fn(...a);
    if (seen.writer === null) {
      try {
        other.prepare("INSERT INTO meta(key, value) VALUES ('worker_write', '1') ON CONFLICT(key) DO UPDATE SET value = value + 1").run();
        seen.writer = 'committed';
      } catch (e) {
        if ((e as { code?: string }).code !== 'SQLITE_BUSY') throw e;
        seen.writer = 'busy';
      }
    }
    return out;
  };
  (h.sqlite as unknown as { prepare: (sql: string) => unknown }).prepare = (sql: string) => {
    const stmt = prepare(sql);
    if (seen.writer !== null || !new RegExp(`from "${table}"`, 'i').test(sql)) return stmt;
    const s = stmt as unknown as Record<'get' | 'all', (...a: unknown[]) => unknown>;
    s.get = wrap(s.get.bind(stmt));
    s.all = wrap(s.all.bind(stmt));
    return stmt;
  };
  return { seen, close: () => { (h.sqlite as unknown as { prepare: unknown }).prepare = prepare; other.close(); } };
}

const post = (url: string, body: unknown) =>
  new Request(`http://127.0.0.1:3000${url}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const params = (p: Record<string, string> = {}) => ({ params: Promise.resolve(p) });

describe('read-then-write transactions hold the write lock from BEGIN', () => {
  it('setReview: a worker commit cannot slip in after its read', async () => {
    const { h, file } = await appDb();
    const probe = writerAfterFirstRead(h, file, 'reviews');
    try {
      expect(setReview(h, 'LP16002', 'price', { note: 'checked' })).toMatchObject({ note: 'checked' });
      expect(probe.seen.writer).toBe('busy');
    } finally {
      probe.close();
    }
    expect(reviewMap(h, 'LP16002').price?.note).toBe('checked');
  });

  it('reopenChanged: the re-open of a changed Done product commits', async () => {
    const { h, file } = await appDb();
    markDone(h, productRow(h, 'penguin')!);
    const changed = { ...productRow(h, 'penguin')!, title: 'Penguin Pop-Up Card (new)' };
    const probe = writerAfterFirstRead(h, file, 'signoffs');
    try {
      expect(reopenChanged(h, [changed]).map(([key]) => key)).toEqual(['LP16001']);
      expect(probe.seen.writer).toBe('busy');
    } finally {
      probe.close();
    }
  });

  it('bulk reviews, Done and Done-all-pass routes answer 200, not a 500 from SQLITE_BUSY_SNAPSHOT', async () => {
    const { h, file } = await appDb();
    const routes: [string, () => Promise<Response>][] = [
      ['bulk', () => bulkPost(post('/api/reviews/bulk', { rows: [{ handle: 'moose', item: 'price' }], review_status: 'OK' }), params())],
      ['done', () => signoffsPost(post('/api/signoffs', { action: 'done', handles: ['tree'] }), params())],
      ['all-pass', () => doneAllPass(post('/api/collections/xmas/done-all-pass', {}), params({ handle: 'xmas' }))],
    ];
    for (const [name, call] of routes) {
      const probe = writerAfterFirstRead(h, file, 'products');
      try {
        expect([name, (await call()).status]).toEqual([name, 200]);
        expect([name, probe.seen.writer]).toEqual([name, 'busy']);
      } finally {
        probe.close();
      }
    }
    expect(scalar(h, "SELECT COUNT(*) FROM meta WHERE key = 'worker_write'")).toBe(0);
  });
});
