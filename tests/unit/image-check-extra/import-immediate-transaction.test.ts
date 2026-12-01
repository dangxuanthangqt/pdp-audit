// The import takes the write lock when it starts (BEGIN IMMEDIATE), so a web write in the middle of it waits for the
// import instead of making the import fail with SQLITE_BUSY_SNAPSHOT after it had already read.
import path from 'node:path';
import { expect, it } from 'vitest';
import { storeImports, type PreparedImport } from '@/lib/image-check/import';
import { seedWeb } from '../../helpers/builders';
import { exec, one, tmpPathFixture } from '../../helpers/memory-db';
import { result } from '../image-check/image-check-test-setup';

const tmp = tmpPathFixture();

it('a writer arriving after the import read a product does not break the import', async () => {
  const file = path.join(tmp.tmpPath(), 't.db');
  const importer = tmp.connect(file);
  seedWeb(importer);
  const web = tmp.connect(file);
  web.sqlite.pragma('busy_timeout = 0'); // a blocked writer reports at once; here it shares the importer's thread
  const outcome: { webWrite: string } = { webWrite: 'not tried' };
  // No fingerprint in the result and none in a manifest, so the import reads the product first; then `collection` is
  // read before the first write: the web writes right there, deterministically between the read and the first write.
  const payload = {
    checked_at: '2026-11-26T10:00:00Z',
    get collection() {
      if (outcome.webWrite !== 'not tried') return 'xmas'; // read again for the summary, after the commit
      try {
        exec(web, "UPDATE products SET title='edited on the web' WHERE handle='moose'");
        outcome.webWrite = 'written';
      } catch (e) {
        outcome.webWrite = (e as { code?: string }).code ?? String(e);
      }
      return 'xmas';
    },
  };
  const prepared: PreparedImport = {
    file: 'results.json', payload: payload as never, results: [await result('penguin', 'LP16001')] as never,
    manifest: { fingerprints: new Map(), promptVersion: null } as never,
  };

  const summary = storeImports(importer, [prepared]); // deferred transaction: SQLITE_BUSY_SNAPSHOT
  expect(summary.imported).toBe(1);
  expect(one(importer, "SELECT handle FROM image_checks WHERE handle='penguin'")).toBeTruthy();
  expect(outcome.webWrite).toMatch(/^SQLITE_BUSY/); // the web writer had to wait for the import
});
