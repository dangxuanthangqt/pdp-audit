// Environment of the app and the worker in a real-data run. Every setting the run depends on is set here explicitly, so a
// value in the user's shell or local env file can neither point the run at the live data nor at another site.
// The Cloudflare header (if the user has one) is passed through but never printed.

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateSecretHeader } from '@/lib/fetch/fetch-config';
import { REAL_BASE_URL, REAL_CONSTRUCTOR_URL, REAL_DIST_DIR, REAL_ENV, readLocalEnv, realRunPaths } from './real-run-paths';

/**
 * The Cloudflare header from the shell or the local env file, or null. The value is never printed: it is checked here, with
 * the app's own rules, so a malformed one (a line break would make undici echo it in an error) stops the run with a message
 * that names only the setting.
 */
export function cloudflareHeader(): { name: string; value: string } | null {
  const local = readLocalEnv();
  const get = (key: string) => process.env[key]?.trim() || local[key]?.trim() || '';
  const name = get('CF_SECRET_HEADER_NAME');
  const value = get('CF_SECRET_HEADER_VALUE');
  return name && value ? validateSecretHeader({ name, value }) : null;
}

export function realAppEnvironment(runDir: string): NodeJS.ProcessEnv {
  const paths = realRunPaths(runDir);
  const cf = cloudflareHeader();
  const guard = pathToFileURL(path.join(import.meta.dirname, 'egress-allowlist-guard.mjs')).href;
  return {
    ...process.env,
    NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1',
    PDP_DATA_DIR: paths.dataDir, PDP_AI_QUEUE_DIR: paths.queueDir,
    LOVEPOP_BASE_URL: REAL_BASE_URL, CONSTRUCTOR_URL: REAL_CONSTRUCTOR_URL, PDP_IMAGE_HOSTS: '',
    PDP_HOLIDAYS_OFFLINE: '1',
    CF_SECRET_HEADER_NAME: cf?.name ?? '', CF_SECRET_HEADER_VALUE: cf?.value ?? '',
    [REAL_ENV.distDir]: REAL_DIST_DIR,
    E2E_EGRESS_LOG: paths.egressLog,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${guard}`.trim(),
  };
}
