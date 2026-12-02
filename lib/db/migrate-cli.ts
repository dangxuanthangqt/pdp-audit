import { ensureRulesSeeded } from '@/lib/rules/import/ensure-rules-seeded';
import { closeDb, getDbHandle } from './client';
import { loadLocalEnv } from './paths';

// `npm run db:migrate` (setup.bat runs it after every update of the app): opening the database applies pending
// migrations; then empty rule tables are filled from rules/rules-seed.json (ensureRulesSeeded; rules already in the
// database are never touched). A seed that fails does not fail the setup: the app starts, shows why and stops only the
// checking jobs.
loadLocalEnv();
try {
  const h = getDbHandle();
  console.log(`Database ready (migrations applied): ${h.file}`);
  const rules = ensureRulesSeeded(h);
  if (rules.status === 'current') console.log('Rules: kept as stored in the database.');
  else if (rules.status === 'seeded') console.log(`Rules: empty database filled from rules/rules-seed.json (${rules.changes} change(s), rules version ${rules.rulesVersion}).`);
  else console.warn(`Rules: not brought up to date (${rules.status}). ${rules.block.message}\n${rules.block.technical}`);
} catch (err) {
  console.error(`db:migrate failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  closeDb();
}
