// The E2E database is a migrated copy of the golden Python audit.db: db:migrate-python never writes the rule tables, so
// the rules there come from the app itself, which fills the empty rule tables from rules/rules-seed.json (since the
// cutover). On a real install `npm run db:migrate` (setup) usually seeds first; this run starts no db:migrate, so the
// worker seeds right after taking its lock (worker/main.ts), or the web app on its first rules read if that comes
// first. The run waits for that seed and checks it: 72 product types and exactly one seed change set (never two).

import Database from 'better-sqlite3';

export const EXPECTED_PRODUCT_TYPES = 72;
const WAIT_MS = 30_000;

function counts(dbFile: string): { types: number; syncs: number } {
  const db = new Database(dbFile, { readonly: true, timeout: 10_000 });
  try {
    const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
    return {
      types: count('SELECT count(*) AS n FROM rule_product_types'),
      syncs: count("SELECT count(*) AS n FROM rule_change_sets WHERE source = 'seed'"),
    };
  } finally {
    db.close();
  }
}

export async function assertRulesImported(dbFile: string): Promise<void> {
  const until = Date.now() + WAIT_MS;
  let seen = counts(dbFile);
  while (seen.syncs === 0 && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 250));
    seen = counts(dbFile);
  }
  if (seen.types !== EXPECTED_PRODUCT_TYPES || seen.syncs !== 1) {
    throw new Error(`the app did not seed the rules at start: ${seen.types} product types (expected ${EXPECTED_PRODUCT_TYPES}), ${seen.syncs} seed change sets (expected 1)`);
  }
}
