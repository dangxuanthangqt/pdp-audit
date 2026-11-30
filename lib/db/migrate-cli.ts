import { closeDb, getDbHandle } from './client';
import { loadLocalEnv } from './paths';

// `npm run db:migrate`: opening the database applies pending migrations.
loadLocalEnv();
try {
  const { file } = getDbHandle();
  console.log(`Database ready (migrations applied): ${file}`);
} catch (err) {
  console.error(`db:migrate failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  closeDb();
}
