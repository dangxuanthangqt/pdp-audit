// CONSTRUCTOR_URL (env) moves the Constructor.io origin, so an offline scan can be run end to end against a local stub
// without network (tester item). It is read when lib/fetch/fetch-config.ts loads; the worker and the CLI therefore load
// .env.local / .env before any other import (lib/db/load-local-env-on-import.ts).
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, noSleep } from '../../helpers/http-fakes';

afterEach(() => {
  delete process.env.CONSTRUCTOR_URL;
  vi.resetModules();
});

describe('CONSTRUCTOR_URL', () => {
  it('defaults to the Constructor.io API', async () => {
    vi.resetModules();
    expect((await import('@/lib/fetch/fetch-config')).CONSTRUCTOR_URL).toBe('https://ac.cnstrc.com');
  });

  it('an env value sends the browse requests to that origin', async () => {
    process.env.CONSTRUCTOR_URL = ' http://127.0.0.1:9911 ';
    vi.resetModules();
    const { createConstructorClient, constructorBrowse } = await import('@/lib/fetch/constructor');
    const seen: string[] = [];
    const client = createConstructorClient({
      fetch: async (req) => {
        seen.push(req.url);
        return jsonResponse({ response: { results: [{ value: 'a', data: { url: '/products/a' } }], total_num_results: 1 } });
      },
      sleep: noSleep, rateLimitLog: null, maxRetries: 0,
    });
    expect(await constructorBrowse(client, 'holiday-cards', 'key_x')).toHaveLength(1);
    expect(seen[0]).toMatch(/^http:\/\/127\.0\.0\.1:9911\/browse\/collection_id\/holiday-cards\?/);
  });

  it('the worker and the CLI load the env files before any other module', () => {
    for (const entry of ['worker/main.ts', 'scripts/cli.ts']) {
      const firstImport = fs.readFileSync(path.join(process.cwd(), entry), 'utf8').split('\n').find((l) => l.startsWith('import '));
      expect([entry, firstImport]).toEqual([entry, "import '@/lib/db/load-local-env-on-import';"]);
    }
  });
});
