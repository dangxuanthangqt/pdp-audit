// npm run rules:import -- --file <rules.json> --reason "<why>" [--dry-run] [--yes]
// Imports a rules file (the format of `npm run rules:export`) into the app database (PDP_DATA_DIR, default ./data; its
// path goes to stderr) through the same draft → apply path as the import screen: the file is read and checked as a
// whole (all or nothing), the difference is printed, then — after a `y` or with --yes — the database is backed up and ONE
// change set (source import, with the file name and sha256) is written. The actor is PDP_RULES_ACTOR, else the machine user.
//   --dry-run   print the difference and the problems, then the impact on the checked products (the real checkers run
//               twice, on the rules now and on the rules with the file: up to a minute on the real catalog); no draft and
//               no rules-change backup, --reason is not needed. Opening
//               the database still migrates an old one (a pre-migrate backup first) and fills empty rules from the seed:
//               each says so on stdout ("Database migrated to 0002", "[rules] empty rules filled ...")
//   exit 0 written / nothing to write / --dry-run   1 blocking issue, refused, declined   2 bad usage   3 the rules changed meanwhile
// Stop the web app first if you can: it keeps working, but it reloads the rules at its next request.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { closeDb, openDatabase, setProcessDbHandle, type DbHandle } from '@/lib/db/client';
import { appliedMigrationCount, runMigrations } from '@/lib/db/migrate';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { applyRuleDraft, MAX_REASON_LENGTH } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { computeDraftImpact } from '@/lib/rules/edit/draft-impact';
import { impactLines } from '@/lib/rules/edit/format-impact-summary';
import { EXIT_OK, EXIT_REFUSED, EXIT_USAGE, refusalExitCode, summaryLines } from '@/lib/rules/edit/format-draft-summary';
import { cliActor } from '@/lib/rules/edit/rule-actor';
import { discardDraft } from '@/lib/rules/edit/rule-drafts-store';
import { decodeRuleFileBytes, RuleFileRefused } from '@/lib/rules/edit/rule-file-upload';
import { parseCliFlags } from './parse-cli-flags';

const USAGE = 'usage: npm run rules:import -- --file <rules.json> --reason "<why>" [--dry-run] [--yes]';

/** The app database, migrated; a line says so when this call moved it (the other commands that open it stay silent). */
function openAppDatabase(): DbHandle {
  const h = openDatabase(getDbFilePath(), { migrate: false });
  try {
    const was = appliedMigrationCount(h);
    runMigrations(h);
    const now = appliedMigrationCount(h);
    if (now !== was) {
      const label = (n: number) => String(n - 1).padStart(4, '0');
      console.log(`Database migrated to ${label(now)}${was > 0 ? ` (was ${label(was)})` : ' (new database)'}`);
    }
    setProcessDbHandle(h);
    return h;
  } catch (err) {
    h.sqlite.close();
    throw err;
  }
}

async function confirmed(yes: boolean): Promise<boolean> {
  if (yes) return true;
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  // stdin closed before an answer (nothing piped in): readline never settles the question, so wait for either.
  const closed = new Promise<string>((resolve) => rl.once('close', () => resolve('')));
  try {
    return /^y(es)?$/i.test((await Promise.race([rl.question('Apply these changes? [y/N] '), closed])).trim());
  } finally {
    rl.close();
  }
}

async function main(argv: string[]): Promise<number> {
  loadLocalEnv();
  const flags = parseCliFlags(argv, { values: ['--file', '--reason'], switches: ['--dry-run', '--yes'] });
  const file = flags?.values['--file'];
  const reason = flags?.values['--reason']?.trim();
  const dryRun = flags?.switches.has('--dry-run') ?? false;
  const tooLong = (reason?.length ?? 0) > MAX_REASON_LENGTH;
  if (!flags || !file || tooLong || (!dryRun && !reason)) {
    console.error(tooLong ? `The reason is at most ${MAX_REASON_LENGTH} characters.\n${USAGE}` : USAGE);
    return EXIT_USAGE;
  }
  let bytes: Buffer;
  try {
    bytes = fs.readFileSync(path.resolve(file));
  } catch {
    console.error(`No readable file at ${path.resolve(file)}\n${USAGE}`);
    return EXIT_USAGE;
  }
  try {
    const upload = decodeRuleFileBytes(path.basename(file), bytes);
    console.error(`Database: ${getDbFilePath()}`);
    const h = openAppDatabase();
    ensureRulesOnce(h);
    const change = { kind: 'file', text: upload.text, fileName: upload.fileName } as const;
    const out = createRuleDraft(h, { change, kind: 'import', actor: cliActor(), fileSha256: upload.sha256, check: dryRun });
    for (const line of summaryLines(out)) console.log(line);
    if (!out.canApply) return EXIT_REFUSED;
    if (out.nothingChanged) {
      console.log('The file holds the rules the app has now: nothing to import.');
      return EXIT_OK;
    }
    if (dryRun) {
      console.error('Measuring the impact on the checked products ...');
      for (const line of impactLines(await computeDraftImpact(h, change))) console.log(line);
      console.log('--dry-run: nothing was written.');
      return EXIT_OK;
    }
    console.log('Impact on the checked products: run with --dry-run to see it.');
    if (!(await confirmed(flags.switches.has('--yes')))) {
      discardDraft(h, out.draftId!);
      console.error('Declined: nothing was written.');
      return EXIT_REFUSED;
    }
    const done = applyRuleDraft(h, out.draftId!, reason!);
    console.log(`Imported: change set ${done.changeSetId}, rules version ${done.rulesVersion}.`);
    console.log(`Backup before the change: ${done.backupFile}`);
    return EXIT_OK;
  } catch (err) {
    console.error(`rules:import refused: ${err instanceof RuleFileRefused ? err.message : err instanceof Error ? err.message : String(err)}`);
    return refusalExitCode(err);
  } finally {
    closeDb();
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(`rules:import failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = EXIT_REFUSED;
  },
);
