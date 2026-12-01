import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// A server component that imports a constant from a 'use client' module gets a client reference, not the value: using it
// in a template string throws "Cannot access X.toString on the server" at render time. Vitest renders without an RSC
// boundary and `next build` does not render force-dynamic pages, so only this static check catches it. Shared class
// constants go in plain modules (e.g. components/features/product-detail/detail-table-classes.ts).
const ROOT = resolve(__dirname, '../../..');
const SCANNED = ['app', 'components'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const isClient = (src: string) => /^\s*['"]use client['"]/.test(src);

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith('@/') ? join(ROOT, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  return ['.tsx', '.ts', '/index.tsx', '/index.ts'].map((ext) => base + ext).find(existsSync) ?? null;
}

function serverImportsOfClientConstants(): string[] {
  const files = SCANNED.flatMap((d) => sourceFiles(join(ROOT, d)));
  const sources = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));
  const clientConstants = new Map<string, Set<string>>();
  for (const [file, src] of sources) {
    if (!isClient(src)) continue;
    const names = [...src.matchAll(/^export const ([A-Z][A-Z0-9_]*)\b/gm)].map((m) => m[1] ?? '');
    if (names.length) clientConstants.set(file, new Set(names));
  }
  const problems: string[] = [];
  for (const [file, src] of sources) {
    if (isClient(src)) continue;
    for (const [, names = '', spec = ''] of src.matchAll(/^import\s+(?!type\b)\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/gm)) {
      const target = resolveImport(file, spec);
      const constants = target && clientConstants.get(target);
      if (!constants) continue;
      const imported = names.split(',').map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0] ?? '');
      for (const name of imported) if (constants.has(name)) problems.push(`${relative(ROOT, file)} imports ${name} from ${relative(ROOT, target)}`);
    }
  }
  return problems;
}

describe('server/client boundary', () => {
  it('no server module imports a constant from a "use client" module', () => {
    expect(serverImportsOfClientConstants()).toEqual([]);
  });
});
