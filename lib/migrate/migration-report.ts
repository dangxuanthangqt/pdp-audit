// Text report of a migration run: per-table counts source → target, what was left out and why, rows that attach to
// no product, SKU facts, the review sample, backup and cache copy.

import type { MigrationReport } from './run-migration';

const pad = (v: string | number, n: number): string => String(v).padStart(n);

export function formatMigrationReport(r: MigrationReport, maxListed = 50): string {
  const out: string[] = [`${r.dryRun ? 'DRY RUN (rolled back): ' : ''}${r.from} → ${r.to}`];
  if (r.backup) out.push(`Backup before migration: ${r.backup.file} (integrity ${r.backup.integrity})`);
  if (r.appData.length) {
    out.push(r.dryRun ? 'The target holds data written by the new app; a real run is refused unless --force:'
      : '--force: migrated over data written by the new app (restore the backup above to undo):', ...r.appData.map((x) => `  - ${x}`));
  }
  out.push('', `${'table'.padEnd(20)}${pad('source', 8)}${pad('before', 8)}${pad('insert', 8)}${pad('update', 8)}${pad('same', 8)}${pad('kept', 6)}${pad('skip', 6)}${pad('after', 8)}`);
  for (const t of r.tables) {
    out.push(`${t.table.padEnd(20)}${pad(t.source, 8)}${pad(t.before, 8)}${pad(t.inserted, 8)}${pad(t.updated, 8)}${pad(t.unchanged, 8)}` +
      `${pad(t.keptNewer, 6)}${pad(t.skipped, 6)}${pad(t.after, 8)}`);
  }
  const notes = r.tables.flatMap((t) => [
    ...(t.missingInSource ? [`${t.table}: not in the source database`] : []),
    ...Object.entries(t.skipReasons).map(([why, n]) => `${t.table}: ${n} row(s) skipped – ${why}`),
    ...(t.droppedColumns.length ? [`${t.table}: column(s) not in the new schema, not copied: ${t.droppedColumns.join(', ')}`] : []),
    ...(t.keptNewer ? [`${t.table}: ${t.keptNewer} row(s) kept because the target copy is newer`] : []),
  ]);
  for (const [table, why] of Object.entries(r.notMigrated)) notes.push(`${table}: not migrated – ${why}`);
  out.push('', ...notes);
  out.push('', `Rows that attach to no product or collection: ${r.unmapped.length}`);
  for (const u of r.unmapped.slice(0, maxListed)) out.push(`  ${u.table}: ${u.key} – ${u.reason}`);
  if (r.unmapped.length > maxListed) out.push(`  … ${r.unmapped.length - maxListed} more`);
  out.push('', ...r.skuNotes);
  out.push('', `Review sample: ${r.sample.ok}/${r.sample.checked} reviews show on the right product`);
  for (const f of r.sample.failures) out.push(`  ${f}`);
  if (r.httpCache) {
    const c = r.httpCache;
    out.push('', `HTTP cache ${c.source}: ${c.copied} ${r.dryRun ? 'to copy' : 'copied'}, ${c.existing} already there, ${c.ignored} ignored`);
  }
  return out.join('\n');
}
