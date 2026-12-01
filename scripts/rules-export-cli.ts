// npm run rules:export [-- --out <file>] [--exported-at <YYYY-MM-DDTHH:MM:SS>]
// Writes the rules of the app database (PDP_DATA_DIR, default ./data; its path goes to stderr) as the one interchange
// file (lib/rules/rule-file/rule-file-format.ts), scope full, to stdout or <file>. The header carries the stored
// `rules_version` and `exported_at` (now, or the value given), so two exports of the same database with the same
// --exported-at are byte-identical. Rules are read through the database source (an older stored shape is upgraded in
// memory, never in the database).
//   exit 0  written   exit 1  the stored rules have a blocking issue (listed)   exit 2  bad usage

import fs from 'node:fs';
import path from 'node:path';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import { formatIssue } from '@/lib/rules/rule-issue';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { parseCliFlags } from './rules-sync/parse-cli-flags';

const USAGE = 'usage: npm run rules:export [-- --out <file>] [--exported-at <YYYY-MM-DDTHH:MM:SS>]';
const LOCAL_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

function main(argv: string[]): number {
  loadLocalEnv();
  const flags = parseCliFlags(argv, { values: ['--out', '--exported-at'] });
  const exportedAt = flags?.values['--exported-at'] ?? nowIso();
  if (!flags || !LOCAL_TIMESTAMP.test(exportedAt) || Number.isNaN(Date.parse(exportedAt))) {
    console.error(USAGE);
    return 2;
  }
  console.error(`Database: ${getDbFilePath()}`);
  try {
    const snapshot = createDatabaseRuleSource(getDbHandle()).load();
    const blocking = snapshot.issues.filter((i) => i.severity === 'error');
    if (!snapshot.data || blocking.length) {
      console.error(['rules:export: the stored rules cannot be exported:', ...blocking.map(formatIssue)].join('\n'));
      return 1;
    }
    const text = writeRuleFile(snapshot.data, { scope: 'full', rulesVersion: Number(snapshot.version), exportedAt });
    const out = flags.values['--out'];
    if (out) {
      fs.writeFileSync(path.resolve(out), text);
      console.error(`Rules written: ${path.resolve(out)} (rules version ${snapshot.version})`);
    } else process.stdout.write(text);
    return 0;
  } catch (err) {
    console.error(`rules:export failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    closeDb();
  }
}

process.exitCode = main(process.argv.slice(2));
