// Proof that the egress guard really is loaded in the processes of this run. The specs assert that the guard's log stays
// empty, which would also be true if the guard never loaded (a NODE_OPTIONS that a wrapper replaced, an odd path). So before
// anything touches the site, a throw-away node process gets the exact environment of the app and tries to connect to a host
// nobody may reach: the guard must refuse it and write the line. The log is emptied afterwards, so the specs start clean.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const CANARY_HOST = 'e2e-canary.invalid';
const SCRIPT = `require('node:net').connect(80, '${CANARY_HOST}').on('error', () => process.exit(0)).on('connect', () => process.exit(3))`;

export function assertEgressGuardIsActive(env: NodeJS.ProcessEnv, egressLog: string): void {
  fs.writeFileSync(egressLog, '');
  const run = spawnSync(process.execPath, ['-e', SCRIPT], { env, timeout: 15_000, encoding: 'utf8' });
  const logged = fs.readFileSync(egressLog, 'utf8');
  if (run.status !== 0 || !logged.includes(`refused connection to ${CANARY_HOST}`)) {
    throw new Error(
      `the egress guard is not active in the processes of this run (a canary connection to ${CANARY_HOST} was not refused; ` +
      `exit ${run.status}). Nothing was sent to lovepop.com. Check NODE_OPTIONS and tests/e2e-real/support/egress-allowlist-guard.mjs.`,
    );
  }
  fs.writeFileSync(egressLog, '');
}
