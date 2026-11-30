import path from 'node:path';

/** Project root: the app and the worker always start from it (npm scripts). */
export function getProjectRoot(): string {
  return process.cwd();
}

/** Folder for the SQLite file, uploads and backups: env PDP_DATA_DIR, else <root>/data. */
export function getDataDir(): string {
  const fromEnv = process.env.PDP_DATA_DIR?.trim();
  return fromEnv ? path.resolve(fromEnv) : path.join(getProjectRoot(), 'data');
}

export function getDbFilePath(): string {
  return path.join(getDataDir(), 'pdp-audit.db');
}

export function getMigrationsDir(): string {
  return path.join(getProjectRoot(), 'lib', 'db', 'migrations');
}

/**
 * Load .env.local / .env for standalone processes (worker, scripts). `next dev` does this
 * itself. Variables that are already set win, so a real environment is never overridden.
 */
export function loadLocalEnv(): void {
  for (const file of ['.env.local', '.env']) {
    try {
      process.loadEnvFile(file); // relative to the project root (cwd)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
  }
}
