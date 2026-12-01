// npm run rules:sync [-- --python <folder of the Python tool>] [--root <project folder>] [--overwrite-app-changes]
// Copies the Python rule YAML into rules/ and config/ of the project folder (default: this one), imports it, writes one
// python-sync change set into the app database (PDP_DATA_DIR, default ./data; its path is printed first).
// --overwrite-app-changes takes the Python copies over a change made in the app (refused without it).
// Exit codes: scripts/rules-sync/sync-rules-from-python.ts.

import path from 'node:path';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { getDbFilePath, getProjectRoot, loadLocalEnv } from '@/lib/db/paths';
import { OVERWRITE_APP_CHANGES_FLAG } from '@/lib/rules/import/import-into-database';
import { parseCliFlags } from './parse-cli-flags';
import { defaultPythonRoot, syncActor, syncRulesFromPython } from './sync-rules-from-python';

const USAGE = `usage: npm run rules:sync [-- --python <folder of lovepop-pdp-audit>] [--root <project folder>] [${OVERWRITE_APP_CHANGES_FLAG}]`;

function main(argv: string[]): number {
  loadLocalEnv();
  const flags = parseCliFlags(argv, { values: ['--python', '--root'], switches: [OVERWRITE_APP_CHANGES_FLAG] });
  if (!flags) {
    console.error(USAGE);
    return 2;
  }
  const root = path.resolve(flags.values['--root'] ?? getProjectRoot());
  const pythonRoot = flags.values['--python'] ? path.resolve(flags.values['--python']) : defaultPythonRoot(root);
  console.log(`Database: ${getDbFilePath()}`);
  try {
    const overwriteAppChanges = flags.switches.has(OVERWRITE_APP_CHANGES_FLAG);
    const out = syncRulesFromPython({ projectRoot: root, pythonRoot, openHandle: getDbHandle, actor: syncActor(), overwriteAppChanges });
    (out.code === 0 ? console.log : console.error)(out.lines.join('\n'));
    return out.code;
  } catch (err) {
    console.error(`rules:sync failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    closeDb();
  }
}

process.exitCode = main(process.argv.slice(2));
