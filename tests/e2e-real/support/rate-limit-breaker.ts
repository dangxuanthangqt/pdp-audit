// Circuit breaker for the real site. The first sign of a block (the preflight, or a job that ended with the app's 429
// message) writes <run dir>/storefront-blocked.json; from then on no spec tagged @network talks to lovepop.com again.
// Default: those specs are SKIPPED with the reason. E2E_REAL_STRICT=1: they FAIL, so a block cannot hide a broken run.

import fs from 'node:fs';
import { RATE_LIMIT_MESSAGE } from '@/lib/fetch/http-errors';
import { REAL_ENV, realRunPaths } from './real-run-paths';

export interface BlockRecord {
  reason: string;
  status: number | null;
  at: string;
}

export const isStrict = (): boolean => process.env[REAL_ENV.strict] === '1';

export function readBlock(runDir: string): BlockRecord | null {
  const file = realRunPaths(runDir).blockedFile;
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as BlockRecord) : null;
}

export function markBlocked(runDir: string, reason: string, status: number | null): void {
  const record: BlockRecord = { reason, status, at: new Date().toISOString() };
  fs.writeFileSync(realRunPaths(runDir).blockedFile, JSON.stringify(record, null, 2));
}

/** The first sentence of the app's 429 job error: enough to recognise it, whatever follows. */
const RATE_LIMIT_MARK = RATE_LIMIT_MESSAGE.split(' (')[0]!;

/** True when a job's error text is the app's "lovepop.com is limiting our requests" message. */
export const isRateLimitError = (jobError: string | null | undefined): boolean => !!jobError && jobError.includes(RATE_LIMIT_MARK);

/** Why a @network test must not run now, or null. */
export const blockedReason = (runDir: string): string | null => {
  const b = readBlock(runDir);
  return b ? `${b.reason} (since ${b.at}); see ${realRunPaths(runDir).dataDir}\\logs\\rate_limits.log` : null;
};
