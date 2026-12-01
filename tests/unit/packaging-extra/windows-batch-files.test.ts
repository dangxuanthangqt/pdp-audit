// Static contract of the two Windows launchers (they cannot run here): CRLF endings, quoted paths (the folder may
// contain spaces), Node 24 check, and every npm script or file they call exists.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const read = (name: string) => fs.readFileSync(path.join(ROOT, name), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

describe.each(['Start PDP Audit.bat', 'setup.bat'])('%s', (name) => {
  const text = read(name);

  it('uses CRLF line endings only (and .gitattributes keeps them)', () => {
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    expect(read('.gitattributes')).toMatch(/^\*\.bat text eol=crlf$/m);
  });

  it('runs from its own folder, quoted, and refuses a Node major other than 24', () => {
    expect(text).toContain('cd /d "%~dp0"');
    expect(text).toContain('if not "%NODE_MAJOR%"=="v24"');
    expect(read('.nvmrc').trim()).toBe('24');
  });

  it('every npm script it calls exists', () => {
    const called = [...text.matchAll(/call npm run ([\w:-]+)/g)].map((m) => m[1]!);
    for (const s of called) expect(scripts, `npm run ${s}`).toHaveProperty(s);
  });
});

describe('Start PDP Audit.bat', () => {
  it('starts scripts/start.ts with node itself, and runs setup.bat on the first start', () => {
    const text = read('Start PDP Audit.bat');
    expect(text).toContain('node --import tsx "%~dp0scripts\\start.ts" %*');
    expect(fs.existsSync(path.join(ROOT, 'scripts', 'start.ts'))).toBe(true);
    expect(text).toContain('call "%~dp0setup.bat" nopause');
  });
});

describe('setup.bat', () => {
  it('installs with npm ci (no compiler: .npmrc skips install scripts), migrates, builds', () => {
    const text = read('setup.bat');
    expect(text.indexOf('call npm ci')).toBeLessThan(text.indexOf('call npm run db:migrate'));
    expect(text.indexOf('call npm run db:migrate')).toBeLessThan(text.indexOf('call npm run build'));
    expect(read('.npmrc')).toMatch(/^ignore-scripts=true$/m);
  });
});
