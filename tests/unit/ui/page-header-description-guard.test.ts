import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every list or main page says under its title what the page is for (page-phase-procedure §9.1, plan 261201-2156): its
// PageHeader gets a `description`. The header may sit in the page itself or in a frame component the page renders as JSX
// and imports directly (one level: the Rules pages render RulesPageFrame). A one-line `<PageHeader title={…} />` is still
// allowed for the error branch, as long as one header of the page has a description.
// Exempt: detail pages (a `[param]` folder; their description is figures, not a hint) and redirect-only pages (no JSX).
// Limit: attributes are read with brace counting, so `/>` or `>` inside `{…}` is fine, but a `{` or `}` inside a string
// literal of a prop would throw the count off (none today).
const ROOT = resolve(__dirname, '../../..');
const PAGES_DIR = join(ROOT, 'app', '(pages)');

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageFiles(path);
    return name === 'page.tsx' ? [path] : [];
  });
}

const withoutComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

/** A JSX element or fragment: `<Name`, `<name` or `<>` not glued to an identifier (so `Promise<Metadata>` is not one). */
const hasJsx = (src: string) => /(^|[^\w$.\])])<([A-Za-z][\w.]*[\s/>]|>)/m.test(withoutComments(src));

const isDetailPage = (relPath: string) => relPath.split(sep).some((part) => part.startsWith('['));
const isRedirectOnly = (src: string) => /\bredirect\(/.test(src) && !hasJsx(src);
/** The one exemption rule, used by both tests below. */
const isExempt = (relPath: string, src: string) => isDetailPage(relPath) || isRedirectOnly(src);

/** Attribute text of each `<PageHeader …>` element, up to the `>` or `/>` that closes the tag at brace depth 0. */
function pageHeaderAttributes(src: string): string[] {
  const out: string[] = [];
  for (const match of src.matchAll(/<PageHeader\b/g)) {
    let depth = 0;
    let i = (match.index ?? 0) + match[0].length;
    for (; i < src.length; i += 1) {
      const c = src[i];
      if (c === '{') depth += 1;
      else if (c === '}') depth -= 1;
      else if (depth === 0 && c === '>') break;
    }
    out.push(src.slice((match.index ?? 0) + match[0].length, i));
  }
  return out;
}

/** Sources of the local modules the page imports by name AND renders as `<Name`: its frame components, one level deep. */
function renderedFrameSources(file: string, src: string): string[] {
  return [...src.matchAll(/^import\s+\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/gm)].flatMap(([, names = '', spec = '']) => {
    const rendered = names.split(',').map((n) => n.trim().split(/\s+as\s+/).pop() ?? '').some((n) => n && new RegExp(`<${n}\\b`).test(src));
    if (!rendered) return [];
    const base = spec.startsWith('@/') ? join(ROOT, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(file), spec) : null;
    const found = base && ['.tsx', '.ts', '/index.tsx', '/index.ts'].map((ext) => base + ext).find(existsSync);
    return found ? [readFileSync(found, 'utf8')] : [];
  });
}

/** True when one PageHeader of the page (or of a frame it renders) passes `description`. */
const hasDescribedHeader = (sources: string[]) => sources.flatMap(pageHeaderAttributes).some((attrs) => /\bdescription=/.test(attrs));

function pagesWithoutDescription(): string[] {
  return pageFiles(PAGES_DIR)
    .filter((file) => {
      const src = readFileSync(file, 'utf8');
      if (isExempt(relative(PAGES_DIR, file), src)) return false;
      return !hasDescribedHeader([src, ...renderedFrameSources(file, src)]);
    })
    .map((file) => relative(ROOT, file));
}

describe('page header description guard', () => {
  it('every list or main page passes a description to its PageHeader', () => {
    expect(pagesWithoutDescription()).toEqual([]);
  });

  it('checks the pages it should (detail and redirect-only pages are the only ones left out)', () => {
    const checked = pageFiles(PAGES_DIR)
      .map((f) => relative(PAGES_DIR, f))
      .filter((f) => !isExempt(f, readFileSync(join(PAGES_DIR, f), 'utf8')));
    expect(checked).toContain(join('guide', 'page.tsx'));
    expect(checked).toContain(join('rules', 'catalog', 'page.tsx'));
    expect(checked).toContain('page.tsx');
    expect(checked).not.toContain(join('products', 'page.tsx'));
    expect(checked).not.toContain(join('collections', '[handle]', 'page.tsx'));
  });
});

describe('the checker itself (negative controls)', () => {
  it('flags a header without description, even when `/>` sits inside a prop before where a description would be', () => {
    expect(hasDescribedHeader(['<PageHeader title={t("title")} />'])).toBe(false);
    expect(hasDescribedHeader(['<PageHeader title={t("t")} actions={<Button />} />\n<p description="not a prop of the header" />'])).toBe(false);
    expect(hasDescribedHeader(['<PageHeader title={t("t")} actions={<Button />} description={t("d")} />'])).toBe(true);
    expect(hasDescribedHeader(['<PageHeader title={x} />', '<PageHeader title={x} description={y} />'])).toBe(true);
  });

  it('tells a redirect-only page from one that renders JSX, ignoring generics and comments', () => {
    expect(isRedirectOnly("import { redirect } from 'next/navigation';\n// see <Collections>\nexport default function P(): never { redirect('/x'); }")).toBe(true);
    expect(isRedirectOnly('export async function f(): Promise<Metadata> { redirect("/x"); }')).toBe(true);
    expect(isRedirectOnly('export default function P() { if (a) redirect("/x"); return <Panel title="x" />; }')).toBe(false);
    expect(isRedirectOnly('export default function P() { redirect("/x"); return <>{null}</>; }')).toBe(false);
  });
});
