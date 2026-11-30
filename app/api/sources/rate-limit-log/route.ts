// GET /api/sources/rate-limit-log: download the HTTP 429 evidence log for IT (lib/fetch/rate-limit-log.ts writes it;
// one TSV line per answer, no request header, so no secret). Empty text when nothing was logged yet.

import fs from 'node:fs/promises';
import { rateLimitLogPath } from '@/lib/fetch/fetch-config';
import { jsonError, rejectCrossSite } from '@/lib/jobs/request-guards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const refused = rejectCrossSite(request);
  if (refused) return refused;
  let text = '';
  try {
    text = await fs.readFile(rateLimitLogPath(), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('[api/sources/rate-limit-log] read failed:', err);
      return jsonError(500, 'Could not read the rate-limit log.');
    }
  }
  return new Response(text, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'content-disposition': 'attachment; filename="rate_limits.log"',
      'cache-control': 'no-store',
    },
  });
}
