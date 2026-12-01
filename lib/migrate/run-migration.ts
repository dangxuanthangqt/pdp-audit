// Migration of the Python tool's audit.db into the app database (phase 06, cutover step 4). One transaction for all
// tables; a dry run does the same work and rolls it back. Before writing into a database that already holds data it
// takes a VACUUM INTO backup. The source is read through a private read-only copy (python-db-private-copy.ts): no
// file in the Python folder is created or changed.
// User decision 1: a target that holds data the new app wrote (app-written-data.ts) is refused unless `force`; a dry run
// lists that data instead of refusing.

import fs from 'node:fs';
import path from 'node:path';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { appWrittenData } from './app-written-data';
import { backupDatabase, type BackupResult } from './backup';
import { copyTable, type TableCount } from './copy-table';
import { copyHttpCache, type CacheCopyResult } from './http-cache-copy';
import { skuNotes, unmappedRows, type Unmapped } from './key-coverage';
import { NOT_MIGRATED, TABLES } from './migration-tables';
import { openPythonDb, type PythonDb } from './python-db-reader';
import { verifySampleReviews, type SampleResult } from './verify-sample-reviews';

export interface MigrationReport {
  from: string;
  to: string;
  dryRun: boolean;
  tables: TableCount[];
  notMigrated: Record<string, string>;
  unmapped: Unmapped[];
  skuNotes: string[];
  sample: SampleResult;
  backup: BackupResult | null;
  httpCache: CacheCopyResult | null;
  /** Data the new app wrote in the target (empty when none): refused unless forced; listed by a dry run. */
  appData: string[];
  forced: boolean;
}

export class MigrationRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationRefused';
  }
}

class DryRunRollback extends Error {}

const DATA_TABLES = ['products', 'collections', 'odoo_products', 'check_results', 'reviews', 'signoffs', 'image_checks'];
const hasData = (h: DbHandle): boolean =>
  DATA_TABLES.some((t) => h.sqlite.prepare(`SELECT 1 FROM "${t}" LIMIT 1`).get() !== undefined);

/** The copy, the coverage report and the review sample, all inside one transaction of `h` (rolled back on dry run). */
export function migrateInto(src: PythonDb, h: DbHandle, opts: { dryRun?: boolean; sampleSize?: number } = {}) {
  let result: Pick<MigrationReport, 'tables' | 'unmapped' | 'skuNotes' | 'sample'> | undefined;
  const run = h.sqlite.transaction(() => {
    const tables = TABLES.map((spec) => copyTable(src, h.sqlite, spec));
    result = { tables, unmapped: unmappedRows(h.sqlite), skuNotes: skuNotes(h.sqlite), sample: verifySampleReviews(src, h, opts.sampleSize ?? 20) };
    if (opts.dryRun) throw new DryRunRollback();
  });
  try {
    run();
  } catch (err) {
    if (!(err instanceof DryRunRollback)) throw err;
  }
  return result!;
}

/** A dry run opens an existing target without migrating it: its schema must already have every column we write. */
function assertTargetSchema(h: DbHandle): void {
  for (const spec of TABLES) {
    const have = new Set((h.sqlite.prepare('SELECT name FROM pragma_table_info(?)').all(spec.table) as { name: string }[]).map((r) => r.name));
    const missing = [...spec.columns, ...Object.keys(spec.computed ?? {})].filter((c) => !have.has(c));
    if (missing.length) throw new MigrationRefused(`target table ${spec.table} lacks ${missing.join(', ')}: run \`npm run db:migrate\` first`);
  }
}

function assertPythonDb(src: PythonDb, file: string): void {
  const ok = src.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name IN ('products', 'reviews', 'check_results')").all().length === 3;
  if (!ok) throw new MigrationRefused(`${file} is not an audit.db of the Python tool (products / reviews / check_results missing)`);
}

export interface MigrationOptions {
  from: string;
  to: string;
  dryRun?: boolean;
  /** Python HTTP cache folder to copy (default `<folder of --from>/cache/http`); false = do not copy. */
  httpCache?: string | false;
  /** Data folder of the app, where the cache goes (default: the folder of `to`). */
  dataDir?: string;
  sampleSize?: number;
  backupKeep?: number;
  /** Write even over data the new app wrote (user decision 1); a backup is still taken first. */
  force?: boolean;
}

/** Run the migration end to end (files). Throws MigrationRefused for a refused setup; the target is untouched then. */
export function migrateFromPython(opts: MigrationOptions): MigrationReport {
  const from = path.resolve(opts.from);
  const to = path.resolve(opts.to);
  if (!fs.existsSync(from)) throw new MigrationRefused(`source not found: ${from}`);
  if (fs.existsSync(to) && fs.realpathSync(to) === fs.realpathSync(from)) throw new MigrationRefused('source and target are the same file');
  const existed = fs.existsSync(to);
  const src = openPythonDb(from);
  let h: DbHandle | undefined;
  try {
    assertPythonDb(src, from);
    if (opts.dryRun && !existed) h = openDatabase(':memory:');
    else h = openDatabase(to, { migrate: !opts.dryRun });
    assertTargetSchema(h);
    const appData = existed ? appWrittenData(src, h.sqlite) : [];
    if (appData.length && !opts.dryRun && !opts.force) {
      throw new MigrationRefused(`The target database holds data written by the new app, which this migration would overwrite:\n` +
        `${appData.map((x) => `  - ${x}`).join('\n')}\nNothing was changed. Run again with --force to migrate anyway (a backup is taken first), ` +
        'or pass --to with a new file.');
    }
    const backup = !opts.dryRun && existed && hasData(h)
      ? backupDatabase(h.sqlite, { dir: path.join(path.dirname(to), 'backups'), prefix: 'pre-python-migration', keep: opts.backupKeep })
      : null;
    const core = migrateInto(src, h, { dryRun: opts.dryRun, sampleSize: opts.sampleSize });
    const cacheSrc = opts.httpCache === false ? null : (opts.httpCache ?? path.join(path.dirname(from), 'cache', 'http'));
    const dataDir = opts.dataDir ?? path.dirname(to);
    const httpCache = cacheSrc ? copyHttpCache(cacheSrc, path.join(dataDir, 'cache', 'http'), opts.dryRun) : null;
    return { from, to, dryRun: Boolean(opts.dryRun), ...core, notMigrated: { ...NOT_MIGRATED }, backup, httpCache, appData, forced: Boolean(opts.force) };
  } finally {
    if (h) closeHandle(h);
    src.close();
  }
}
