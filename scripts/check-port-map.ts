// Prove that every pytest node id of the Python tool has exactly one ported Vitest test, and nothing else claims
// to be one. Test titles are `[py:<node id>]` built at run time (it.each rows, template literals), which Vitest's
// static collection cannot expand, so the ported files are RUN (they are expected to be red) and the titles are
// read from the results. The result is written to / compared with tests/port-map.json (node id → Vitest file).
//
//   npx tsx scripts/check-port-map.ts           verify (exit 1 on any missing, extra, duplicate or stale entry)
//   npx tsx scripts/check-port-map.ts --write   regenerate tests/port-map.json, then verify
//
// Keys starting with "_" in port-map.json are notes (`_rule`, `_deviations`), not node ids: they are ignored by the
// comparison and kept by --write.

import fs from 'node:fs';
import path from 'node:path';
import { startVitest } from 'vitest/node';

const ROOT = path.resolve(import.meta.dirname, '..');
const IDS_FILE = path.join(ROOT, 'tests', 'fixtures', 'golden', 'pytest-ids.txt');
const MAP_FILE = path.join(ROOT, 'tests', 'port-map.json');
const TITLE = /^\[py:(.+)\]$/;

function testFilesWithPortedTests(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...testFilesWithPortedTests(p));
    else if (e.name.endsWith('.test.ts') && fs.readFileSync(p, 'utf8').includes('[py:')) out.push(p);
  }
  return out;
}

async function collectTitles(files: string[]): Promise<{ id: string; file: string }[]> {
  const vitest = await startVitest('test', files, { config: path.join(ROOT, 'vitest.config.ts'), watch: false, reporters: [] });
  try {
    const found: { id: string; file: string }[] = [];
    for (const m of vitest.state.getTestModules()) {
      for (const e of m.errors()) throw new Error(`${m.moduleId}: ${e.message}`); // a file that failed to load
      for (const t of m.children.allTests()) {
        const match = TITLE.exec(t.name);
        if (match) found.push({ id: match[1]!, file: path.relative(ROOT, m.moduleId).split(path.sep).join('/') });
      }
    }
    return found;
  } finally {
    await vitest.close();
    process.exitCode = 0; // the ported tests are red until their phase lands; only the mapping decides the exit code
  }
}

async function main(): Promise<number> {
  const write = process.argv.includes('--write');
  const ids = fs.readFileSync(IDS_FILE, 'utf8').split('\n').filter(Boolean);
  const found = await collectTitles(testFilesWithPortedTests(path.join(ROOT, 'tests', 'unit')));
  const expected = new Set(ids);
  const seen = new Map<string, string[]>();
  for (const f of found) seen.set(f.id, [...(seen.get(f.id) ?? []), f.file]);

  const missing = ids.filter((id) => !seen.has(id));
  const extra = [...seen.keys()].filter((id) => !expected.has(id));
  const duplicated = [...seen].filter(([, files]) => files.length > 1).map(([id, files]) => `${id} (${files.join(', ')})`);
  const map = Object.fromEntries(ids.filter((id) => seen.has(id)).map((id) => [id, seen.get(id)![0]!]));

  const file = fs.existsSync(MAP_FILE) ? (JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) as Record<string, unknown>) : {};
  const notes = Object.fromEntries(Object.entries(file).filter(([k]) => k.startsWith('_')));
  if (write) fs.writeFileSync(MAP_FILE, `${JSON.stringify({ ...notes, ...map }, null, 2)}\n`, 'utf8');
  const committed = (write ? { ...map } : Object.fromEntries(Object.entries(file).filter(([k]) => !k.startsWith('_')))) as Record<string, string>;
  const stale = [...new Set([...Object.keys(committed), ...Object.keys(map)])].filter((id) => committed[id] !== map[id]);

  console.log(`port-map: ${ids.length - missing.length}/${ids.length} pytest node ids have a Vitest test, ` +
    `${extra.length} extra, ${duplicated.length} duplicated, ${stale.length} stale in tests/port-map.json`);
  for (const [label, list] of [['missing', missing], ['extra', extra], ['duplicated', duplicated], ['stale', stale]] as const) {
    for (const x of list.slice(0, 50)) console.log(`  ${label}: ${x}`);
  }
  return missing.length || extra.length || duplicated.length || stale.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(err);
    process.exit(2);
  },
);
