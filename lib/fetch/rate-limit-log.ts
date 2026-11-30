// Evidence of every HTTP 429 for IT: one TSV line per answer (time, URL, Cloudflare headers, body start).
// Python `_log_block`. Never fails the request, never writes request headers (the secret header stays out).

import fs from 'node:fs/promises';
import path from 'node:path';
import { pyStrRepr } from '@/lib/py-compat/py-repr';
import { nowIso } from '@/lib/db/time';
import { pyStrip } from '@/lib/py-compat/str-methods';

export interface BlockEvidence {
  url: string;
  status: number;
  headers: Headers;
  /** The response body (text). */
  body: string;
}

/** `time\tHTTP 429\turl\tserver=…\tcf-ray=…\tretry-after=…\tbody='…'` (headers print `None` when absent, like Python). */
export function blockLogLine(e: BlockEvidence, now: Date = new Date()): string {
  const h = (name: string): string => e.headers.get(name) ?? 'None';
  const body = pyStrip([...e.body].slice(0, 80).join(''));
  return (
    `${nowIso(now)}\tHTTP ${e.status}\t${e.url}\t` +
    `server=${h('server')}\tcf-ray=${h('cf-ray')}\tretry-after=${h('retry-after')}\tbody=${pyStrRepr(body)}\n`
  );
}

export async function logBlock(logFile: string | null, e: BlockEvidence): Promise<void> {
  if (logFile === null) return;
  try {
    await fs.mkdir(path.dirname(logFile), { recursive: true });
    await fs.appendFile(logFile, blockLogLine(e), 'utf8');
  } catch {
    // evidence is best effort: a full disk or a locked file must not turn a 429 into another failure
  }
}
