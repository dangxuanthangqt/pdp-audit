import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// A Server Component cannot hand a function (a lucide icon is one) to a Client Component: Next.js throws while rendering
// ("Functions cannot be passed directly to Client Components"). jsdom page tests render everything on the client and cannot
// see that, a real browser pass did. This guards the one prop that crossed the boundary: JobLauncher `icon` is a name.
const ROOT = path.resolve(process.cwd());
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(path.join(dir, n)).isDirectory() ? walk(path.join(dir, n)) : [path.join(dir, n)]));
const files = ['app/(pages)', 'components/features'].flatMap((d) => walk(path.join(ROOT, d))).filter((f) => f.endsWith('.tsx'));

describe('server/client boundary', () => {
  it('scans the page and feature components', () => expect(files.length).toBeGreaterThan(40));

  it('JobLauncher icons are string names, never components', () => {
    const offenders = files.flatMap((f) => {
      const text = readFileSync(f, 'utf8');
      return [...text.matchAll(/<JobLauncher\b[^>]*?\bicon=\{/g)].map(() => path.relative(ROOT, f));
    });
    expect(offenders).toEqual([]);
  });

  it('the detector catches a component icon (control)', () => {
    expect(/<JobLauncher\b[^>]*?\bicon=\{/.test('<JobLauncher type="x" icon={Database} />')).toBe(true);
    expect(/<JobLauncher\b[^>]*?\bicon=\{/.test('<JobLauncher type="x" icon="catalog" />')).toBe(false);
  });
});
