// `npm run i18n:scan -- <file or folder>...` prints `file:line: text` for every Vietnamese string literal in the
// .ts/.tsx files given (test files skipped) and exits 1 when there is one, 2 when a path does not exist.
// Default: app components lib/ui.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { findVietnameseLiterals } from './vietnamese-literal-scanner';

const SKIP_DIRS = new Set(['node_modules', '.next', 'test-results']);
const isSource = (f: string) => /\.tsx?$/.test(f) && !/\.(test|spec)\.tsx?$/.test(f) && !f.endsWith('.d.ts');

function* sourceFiles(target: string): Generator<string> {
  if (!statSync(target).isDirectory()) {
    if (isSource(target)) yield target;
    return;
  }
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    yield* sourceFiles(path.join(target, entry.name));
  }
}

const targets = process.argv.slice(2);
const missing = targets.filter((t) => !existsSync(t));
if (missing.length > 0) {
  console.error(`No such file or folder: ${missing.join(', ')}`);
  process.exit(2);
}
let count = 0;
for (const target of targets.length ? targets : ['app', 'components', 'lib/ui']) {
  for (const file of sourceFiles(target)) {
    for (const hit of findVietnameseLiterals(readFileSync(file, 'utf8'), file)) {
      console.log(`${file}:${hit.line}: ${hit.text}`);
      count += 1;
    }
  }
}
if (count > 0) {
  console.error(`${count} Vietnamese string(s) outside messages/ (docs/i18n.md).`);
  process.exitCode = 1;
}
