import { ensureRulesCurrent } from '@/lib/rules/import/ensure-rules-current';
import { closeDb, getDbHandle } from './client';
import { loadLocalEnv } from './paths';

// `npm run db:migrate` (setup.bat runs it after every update of the app): opening the database applies pending
// migrations; then the rules are brought up to date with the Python copies of this build (ensureRulesCurrent). A rules
// import that fails does not fail the setup: the app starts, shows why and stops only the checking jobs.
loadLocalEnv();
try {
  const h = getDbHandle();
  console.log(`Database ready (migrations applied): ${h.file}`);
  const rules = ensureRulesCurrent(h);
  if (rules.status === 'current') console.log('Rules: up to date with the Python copies.');
  else if (rules.status === 'imported') console.log(`Rules: imported from the Python copies (${rules.changes} change(s), rules version ${rules.rulesVersion}).`);
  else console.warn(`Rules: not brought up to date (${rules.status}). ${rules.block.message}\n${rules.block.technical}`);
} catch (err) {
  console.error(`db:migrate failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  closeDb();
}
