// The Python tool is READ ONLY for this app: `rules:sync` reads its YAML and never writes there. Proven on a fake
// Python folder (a changed file, so the sync really copies and imports): every file keeps its bytes and mtime, no file
// is added or removed; and on macOS/Linux (not as root, which ignores permissions) the sync still succeeds with the
// whole folder made read-only.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { syncRulesFromPython } from '@/scripts/rules-sync/sync-rules-from-python';
import { useRulesDb } from './rule-tables-test-db';
import { editFile, useTempRulesProject } from './rules-import-temp-project';

/** Every file under `dir`: relative path → [sha256, mtimeMs]. */
function snapshot(dir: string): Record<string, [string, number]> {
  const out: Record<string, [string, number]> = {};
  for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!e.isFile()) continue;
    const file = path.join(e.parentPath, e.name);
    out[path.relative(dir, file)] = [createHash('sha256').update(fs.readFileSync(file)).digest('hex'), fs.statSync(file).mtimeMs];
  }
  return out;
}

function makeReadOnly(dir: string): void {
  for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) fs.chmodSync(path.join(e.parentPath, e.name), e.isDirectory() ? 0o555 : 0o444);
  fs.chmodSync(dir, 0o555);
}

const canDropWrite = process.platform !== 'win32' && process.getuid?.() !== 0;

describe('rules:sync never writes the Python folder', () => {
  const open = useRulesDb();
  const temp = useTempRulesProject();

  const changedPython = () => {
    const py = temp.python();
    editFile(path.join(py, 'data/rules/retail_prices.yaml'), 'Tri-Fold Card:               { prices: { non_license: 9,', 'Tri-Fold Card:               { prices: { non_license: 10,');
    fs.writeFileSync(path.join(py, 'config/settings.yaml'), fs.readFileSync(path.join(py, 'config/settings.yaml'), 'utf8').replace(/\n/g, '\r\n'));
    return py;
  };

  it('same bytes, same mtimes, same file list after a sync that copied and imported', () => {
    const py = changedPython();
    const before = snapshot(py);
    const out = syncRulesFromPython({ projectRoot: temp.project(), pythonRoot: py, openHandle: open, actor: 'tester' });
    expect(out.code).toBe(0);
    expect(out.lines).toContain('Copied from Python: rules/retail_prices.yaml');
    expect(snapshot(py)).toEqual(before);
  });

  it.runIf(canDropWrite)('succeeds with the Python folder read-only (chmod -R a-w)', () => {
    const py = changedPython();
    const before = snapshot(py);
    makeReadOnly(py);
    const out = syncRulesFromPython({ projectRoot: temp.project(), pythonRoot: py, openHandle: open, actor: 'tester' });
    expect([out.code, out.lines.at(-1)]).toEqual([0, 'Synced: 80 units, 80 changes (change set #1, rules version 1)']);
    expect(snapshot(py)).toEqual(before);
  });
});
