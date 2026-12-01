// GET /api/rules → { rules: { version, lastChange, issues } }: the rules the app runs on (its database: the rules
// version of this reading, the latest change set, every issue with its unit and path). DEVIATION 16: until phase 06 it
// listed the rule files with their loader errors.
// GET /api/rules?name=<file name> → { name, file, modified, text }: one of the 9 Python copies as it is on disk (read
// only, the importer's input, until the cutover). Read-only, and `name` is only looked up in the fixed list of
// LEGACY_RULE_COPIES: it is never used as a path.
import fs from 'node:fs';
import path from 'node:path';
import { getDbHandle } from '@/lib/db/client';
import { getProjectRoot } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { LEGACY_RULE_COPIES } from '@/lib/rules/legacy/legacy-rule-copies';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { handle, HttpError } from '@/lib/views/api-boundary';
import { lastRuleChange } from '@/lib/views/data-status';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BY_NAME = new Map<string, string>(Object.values(LEGACY_RULE_COPIES).map((rel) => [path.posix.basename(rel), rel]));

export const GET = handle('api/rules', (request) => {
  const wanted = new URL(request.url).searchParams.get('name');
  if (wanted === null) {
    const loaded = loadAllRules();
    return Response.json({ rules: { version: loaded.version, lastChange: lastRuleChange(getDbHandle().db), issues: loaded.issues } });
  }
  const rel = BY_NAME.get(wanted);
  if (!rel) throw new HttpError(404, 'Unknown rule file.');
  const abs = path.join(getProjectRoot(), rel);
  if (!fs.existsSync(abs)) throw new HttpError(404, `${rel} does not exist.`);
  const modified = nowIso(fs.statSync(abs).mtime).slice(0, 16);
  return Response.json({ name: path.posix.basename(rel), file: rel, modified, text: fs.readFileSync(abs, 'utf8') });
});
