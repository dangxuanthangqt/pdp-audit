// Shared by the polite client tests: a client over a fake transport and a fake clock.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll } from 'vitest';
import { PoliteClient } from '@/lib/fetch/polite-client';
import type { PoliteClientOptions } from '@/lib/fetch/polite-client';
import { FakeClock } from '../../helpers/http-fakes';

/** A temp folder for the test file that imports this module, removed after it. */
export const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-client-'));
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }));

/** A client over `handler` (called with the request and its 1-based number) and a fake clock; no cache, no log. */
export function make(handler: (req: Request, n: number) => Response | Promise<Response>, opts: PoliteClientOptions = {}) {
  const clock = new FakeClock();
  const requests: Request[] = [];
  const client = new PoliteClient('https://shop.test', {
    fetch: (req) => {
      requests.push(req);
      return handler(req, requests.length);
    },
    sleep: clock.sleep, clock: clock.now, cacheDir: null, rateLimitLog: null, ...opts,
  });
  return { client, clock, requests };
}
