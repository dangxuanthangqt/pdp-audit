// Command line for Claude Code and dev (Python `audit/cli.py`):  npx tsx scripts/cli.ts <command> [options]
// Every command that touches the site or an Odoo workbook is a job on the same queue as the web app: when a worker is
// running it does the work; otherwise the CLI runs the queue itself (one job at a time either way).
// Exit codes as in Python: 0 ok, 1 failed, 2 Odoo or rule-file problem.

import '@/lib/db/load-local-env-on-import';
import { closeHandle, openDatabase, setProcessDbHandle } from '@/lib/db/client';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { makeCliContext, type CliCommand } from '@/lib/jobs/cli-runner';
import { createWorker } from '@/worker/index';
import { accessCommands } from './cli/commands-access';
import { dataCommands } from './cli/commands-data';
import { imageCommands } from './cli/image-commands';
import { scanCommands } from './cli/commands-scan';
import { seasonCommands } from './cli/commands-season';

export const COMMANDS: CliCommand[] = [...dataCommands, ...scanCommands, ...seasonCommands, ...accessCommands, ...imageCommands];

const print = (message: string): void => void process.stdout.write(`${message}\n`);

function usage(): void {
  print('Usage: npx tsx scripts/cli.ts <command> [options]\n\nCommands:');
  for (const c of COMMANDS) print(`  ${c.help}`);
}

export async function main(argv: string[]): Promise<number> {
  const [name, ...args] = argv;
  const command = COMMANDS.find((c) => c.name === name);
  if (!command) {
    usage();
    return name === undefined || name === '--help' || name === '-h' ? 0 : 1;
  }
  loadLocalEnv();
  const handle = openDatabase(getDbFilePath());
  setProcessDbHandle(handle); // the rules (loadAllRules) read through this connection too
  const stop = new AbortController();
  const onSignal = () => {
    print('Stopping …');
    stop.abort();
  };
  process.once('SIGINT', onSignal);
  try {
    const ctx = makeCliContext(handle, print, (log) => createWorker({ handle, log }), stop.signal);
    return await command.run(args, ctx);
  } catch (err) {
    print(`${name}: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    process.off('SIGINT', onSignal);
    closeHandle(handle);
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  },
);
