// Local parity gate on the full golden set (8,257 products × 17 checks = 140,369 rows, gitignored large/ fixtures).
// Skipped when large/ is absent (CI, fresh clones). With env PARITY_PYTHON_DB = the golden audit.db snapshot
// (VACUUM INTO copy, sha256 in large/MANIFEST.json) the same run also goes through lib/migrate/python-db-reader.ts.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comparePyStr } from '@/lib/py-compat/sorting';
import type { Checkers } from '@/lib/checks/context';
import { writeReport, type ParitySummary } from './report';
import { dbSource, fullParity, hasLargeFixtures, largeFile, largeFixtureInput } from './run-parity';

const TIMEOUT = 600_000;
const EXPECTED_ROWS = 140_369;

function expectNoUnexplained(name: string, s: ParitySummary): void {
  const report = writeReport(name, s);
  console.info(`[parity ${s.label}] products ${s.products}, rows compared ${s.outcome.compared}, diffs ${s.outcome.diffs.length} ` +
    `(unexplained ${s.unexplained.length}, allowed ${s.allowed.length}), missing ${s.outcome.missing.length}, extra ${s.outcome.extra.length}`);
  expect(s.outcome.missing, report).toEqual([]);
  expect(s.outcome.extra, report).toEqual([]);
  expect(s.unexplained, report).toEqual([]);
  expect(s.outcome.compared).toBe(EXPECTED_ROWS);
}

/** large/index-stats.json shape of the catalog-wide indexes (Python export-check-inputs.py `index_stats`). */
function indexStats(c: Checkers) {
  const peers = c.price.peers!;
  const groups = peers.entries().map(([k, counter]) => ({
    key: { configuration: k[0], subtype: k[1], size: k[2], licensed: k[3] },
    prices: counter.entries().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
  }));
  const sortKey = (g: (typeof groups)[number]) => [g.key.configuration, g.key.subtype ?? '', g.key.size ?? 0, g.key.licensed ? 1 : 0] as const;
  groups.sort((a, b) => {
    const [x, y] = [sortKey(a), sortKey(b)];
    return comparePyStr(x[0], y[0]) || comparePyStr(x[1], y[1]) || x[2] - y[2] || x[3] - y[3];
  });
  const index = c.name.index!;
  const duplicates = Object.fromEntries([...index.byTitle].filter(([, hs]) => hs.length > 1).map(([t, hs]) => [t, [...hs].sort(comparePyStr)]));
  return {
    peer_index_ready: peers.ready, peer_groups: groups, name_index_ready: index.ready, name_index_duplicates: duplicates,
    price_license_names: [...c.price.licenseNames].sort(comparePyStr),
  };
}

function expectIndexStats(c: Checkers): void {
  const stats = JSON.parse(fs.readFileSync(largeFile('index-stats.json'), 'utf8')) as Record<string, unknown>;
  const mine = indexStats(c);
  for (const k of Object.keys(mine) as (keyof typeof mine)[]) expect(mine[k], k).toEqual(stats[k]);
  expect(c.name.index!.byTitle.size).toBe((stats.counts as Record<string, number>).name_index_titles);
  expect(c.name.index!.info.size).toBe((stats.counts as Record<string, number>).name_index_handles);
}

describe.skipIf(!hasLargeFixtures())('full golden set (local)', () => {
  it('from the large fixtures: indexes equal index-stats.json and every row equals the golden row', () => {
    const { summary, checkers } = fullParity(largeFixtureInput(), 'large fixtures');
    expectIndexStats(checkers);
    expectNoUnexplained('diff-report-full', summary);
  }, TIMEOUT);

  const dbFile = process.env.PARITY_PYTHON_DB?.trim();
  it.skipIf(!dbFile)('from the golden audit.db snapshot through the reader: same result', () => {
    const manifest = JSON.parse(fs.readFileSync(largeFile('MANIFEST.json'), 'utf8')) as { source: { audit_db: { snapshot_sha256: string } } };
    const sha = createHash('sha256').update(fs.readFileSync(dbFile!)).digest('hex');
    expect(sha, 'PARITY_PYTHON_DB is not the snapshot the golden fixtures were exported from').toBe(manifest.source.audit_db.snapshot_sha256);
    const { summary, checkers } = fullParity(dbSource(dbFile!), 'golden audit.db');
    expectIndexStats(checkers);
    expectNoUnexplained('diff-report-db', summary);
  }, TIMEOUT);
});
