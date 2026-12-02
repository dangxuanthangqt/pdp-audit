// GET /api/rules → { rules: { version, lastChange, issues } }: the rules the app runs on (its database: the rules
// version of this reading, the latest change set, every issue with its unit and path). DEVIATION 16: until phase 06 it
// listed the rule files with their loader errors; since the cutover there are no source files to show (`?name=` gone).
import { getDbHandle } from '@/lib/db/client';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { handle } from '@/lib/views/api-boundary';
import { lastRuleChange } from '@/lib/views/data-status';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/rules', () => {
  const loaded = loadAllRules();
  return Response.json({ rules: { version: loaded.version, lastChange: lastRuleChange(getDbHandle().db), issues: loaded.issues } });
});
