// GET /api/rules → {rules: [{name, file, modified, error?}]}: the rule / config files the checks read, with their
// loader errors (DataStatus contract). GET /api/rules?name=<file name> adds `text`, the YAML as it is on disk.
// Read-only, and `name` is only looked up in the fixed list of RULE_FILES: it is never used as a path.
import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { RULE_FILES } from '@/lib/rules/rule-sets';
import { handle, HttpError } from '@/lib/views/api-boundary';
import { ruleFileKey } from '@/lib/views/data-status';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BY_NAME = new Map<string, string>(Object.values(RULE_FILES).map((rel) => [path.posix.basename(rel), rel]));

export const GET = handle('api/rules', (request) => {
  const wanted = new URL(request.url).searchParams.get('name');
  const loaded = loadAllRules();
  const errors = new Map<string, string>(loaded.ok ? [] : loaded.errors.map((e) => [ruleFileKey(e.file), e.lines.join('\n')]));
  const root = getProjectRoot();
  const describe = (rel: string) => {
    const abs = path.join(root, rel);
    const exists = fs.existsSync(abs);
    const error = errors.get(rel);
    return { name: path.posix.basename(rel), file: rel, modified: exists ? nowIso(fs.statSync(abs).mtime).slice(0, 16) : '', ...(error ? { error } : {}) };
  };
  if (wanted === null) return Response.json({ rules: [...BY_NAME.values()].map(describe) });
  const rel = BY_NAME.get(wanted);
  if (!rel) throw new HttpError(404, 'Unknown rule file.');
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new HttpError(404, `${rel} does not exist.`);
  return Response.json({ ...describe(rel), text: fs.readFileSync(abs, 'utf8') });
});
