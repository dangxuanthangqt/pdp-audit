// Side effect only: load .env.local / .env into process.env as soon as this module is evaluated. Standalone entry points
// (worker/main.ts, scripts/cli.ts) import it FIRST, before any module that reads the environment when it loads
// (lib/fetch/fetch-config.ts CONSTRUCTOR_URL). Next.js loads the env files itself. Variables already set win.

import { loadLocalEnv } from './paths';

loadLocalEnv();
