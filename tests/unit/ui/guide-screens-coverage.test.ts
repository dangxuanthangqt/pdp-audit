import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { guideAnchorIds } from '@/components/features/guide/guide-screen-anchors';
import { GUIDE_SCREEN_PAGES } from '@/components/features/guide/guide-screen-pages';
import { GUIDE_SECTION_IDS, GUIDE_SCREEN_SLUGS, type GuideItem, type GuideScreenSpec, type UiLabel } from '@/components/features/guide/guide-screen-spec-types';
import { GUIDE_PARTS, GUIDE_SCREENS } from '@/components/features/guide/guide-sections';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

// Per-screen guide (/guide/<slug>, plan 261201-2156 phase 06 §5): a new page, a new map entry or a new table column cannot
// land without its guide. Every real page has a guide page, every screen-map entry opens one, every guide row has its text in
// vi and en (and no text is left unused), every link inside a guide page points to a section that exists, and every
// `columns` key of a screen's own tables is explained by a row of that page (or skipped here, with the reason), and no ICU
// sample in a label is text of one language (it would show Vietnamese in the English guide).

type Tree = { [key: string]: string | Tree };
const leaves = (tree: Tree, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [`${prefix}${k}`] : leaves(v, `${prefix}${k}.`)));
const catalog = (locale: typeof vi | typeof en, ns: string) => (locale as unknown as Record<string, Tree | undefined>)[ns];

/** `columns` keys a page does not name on purpose, per page. Remove an entry when a row starts explaining it. */
const SKIPPED_COLUMNS: Partial<Record<keyof typeof GUIDE_SCREEN_PAGES, Record<string, string>>> = {
  'collection-detail': {
    'collectionDetail.bubbles.columns.fail': 'explained together with the other counts in row colBubbleCounts (answer A4: fewer rows)',
    'collectionDetail.bubbles.columns.manual': 'explained together with the other counts in row colBubbleCounts',
    'collectionDetail.bubbles.columns.pending': 'explained together with the other counts in row colBubbleCounts',
  },
  rules: {
    'rules.history.columns.open': 'screen-reader name of the open button; the visible button (rules.history.open) is row colOpen',
  },
};

/**
 * ICU samples with letters that read the same in both languages: data (names of collections, products and occasions, an
 * SKU, a check name, a source name the screen shows as is) or "…". Anything else is a UI word: pass `{ key }` instead.
 */
const LANGUAGE_NEUTRAL_SAMPLES = new Set([
  '…', 'Odoo', 'Catalog', 'Christmas', 'Subject', 'ok', 'Advent & Countdown Calendars', 'Advent Calendars',
  'advent-countdown-calendars', 'Christmas Cards, Decor, & More', 'Google, calendar rules',
]);
const isNeutralSample = (value: string) =>
  !/\p{L}/u.test(value) || LANGUAGE_NEUTRAL_SAMPLES.has(value) || /^LP\d+$/.test(value) || /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(value);

const PAGES_DIR = resolve(__dirname, '../../../app/(pages)');
const pageFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? pageFiles(join(dir, name)) : name === 'page.tsx' ? [join(dir, name)] : []));
const routeOf = (file: string) => `/${relative(PAGES_DIR, file).split(sep).slice(0, -1).join('/')}`;
const isRedirectOnly = (file: string) => !/<\w/.test(readFileSync(file, 'utf8')) && /\bredirect\(/.test(readFileSync(file, 'utf8'));

function rowsOf(spec: GuideScreenSpec): { path: string; item: GuideItem }[] {
  const rows: { path: string; item: GuideItem }[] = [];
  const walk = (sections: GuideScreenSpec, prefix: string) => {
    for (const id of GUIDE_SECTION_IDS) {
      if (id === 'columns') for (const table of sections.columns ?? []) rows.push(...table.items.map((item) => ({ path: `${prefix}columns`, item })));
      else rows.push(...(sections[id] ?? []).map((item) => ({ path: `${prefix}${id}`, item })));
    }
  };
  walk(spec, '');
  for (const part of spec.parts ?? []) walk(part.sections, `${part.messageKey}.`);
  return rows;
}

function labelsOf(spec: GuideScreenSpec): UiLabel[] {
  const tables = [spec, ...(spec.parts ?? []).map((p) => p.sections)].flatMap((s) => s.columns ?? []);
  return [...rowsOf(spec).flatMap(({ item }) => (item.label ? [item.label] : [])), ...tables.flatMap((t) => (t.title ? [t.title] : [])), ...(spec.parts ?? []).map((p) => p.label)];
}

const anchorsOf = (spec: GuideScreenSpec) => new Set(guideAnchorIds(spec));

describe('per-screen guide coverage', () => {
  it('every page of the app is explained by one guide page, and every listed route exists', () => {
    // /how-it-works is documentation like /guide (how checks work), not a screen to explain.
    const routes = pageFiles(PAGES_DIR).filter((f) => !routeOf(f).startsWith('/guide') && routeOf(f) !== '/how-it-works' && !isRedirectOnly(f)).map((f) => routeOf(f).replace(/^\/$/, '/'));
    const listed = Object.values(GUIDE_SCREEN_PAGES).flatMap((p) => p.routes);
    expect(routes.filter((r) => !listed.includes(r)), 'pages without a guide page').toEqual([]);
    expect(listed.filter((r) => !routes.includes(r)), 'routes in the registry that are not pages').toEqual([]);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('every entry of the /guide screen map opens a guide page, and every guide page is reachable from the map', () => {
    const rules = anchorsOf(GUIDE_SCREEN_PAGES.rules.spec);
    for (const { id, guide } of GUIDE_SCREENS) {
      const [path = '', anchor] = guide.split('#');
      const slug = path.replace('/guide/', '') as keyof typeof GUIDE_SCREEN_PAGES;
      expect(GUIDE_SCREEN_PAGES[slug], id).toBeDefined();
      if (anchor) expect(slug === 'rules' && rules.has(anchor), `${id} → ${guide}`).toBe(true);
    }
    const reached = new Set(GUIDE_SCREENS.map(({ guide }) => guide.split('#')[0]));
    expect(GUIDE_SCREEN_SLUGS.filter((slug) => !reached.has(`/guide/${slug}`))).toEqual([]);
  });

  for (const slug of GUIDE_SCREEN_SLUGS) {
    it(`${slug}: every row has its text in vi and en, and no text is left without a row`, () => {
      const { spec, namespace, name } = GUIDE_SCREEN_PAGES[slug];
      const expected = new Set(['description', ...rowsOf(spec).map(({ path, item }) => `${path}.${item.id}`)]);
      if (name === `${namespace}.name`) expected.add('name');
      const untitled = [spec, ...(spec.parts ?? []).map((p) => ({ ...p.sections, key: `${p.messageKey}.` }))].flatMap((s) =>
        (s.columns ?? []).filter((t) => !t.title).map((t) => `${'key' in s ? s.key : ''}tables.${t.id}`),
      );
      for (const locale of [vi, en]) {
        const keys = leaves(catalog(locale, namespace) ?? {});
        expect([...expected].filter((k) => !keys.includes(k)), `${namespace} missing`).toEqual([]);
        expect(keys.filter((k) => !expected.has(k) && !untitled.includes(k)), `${namespace} unused`).toEqual([]);
      }
      const ids = rowsOf(spec).map(({ path, item }) => `${path}.${item.id}`);
      expect(new Set(ids).size, 'row ids are unique within a section').toBe(ids.length);
    });

    it(`${slug}: every link to a guide section points to one that exists`, () => {
      for (const { item } of rowsOf(GUIDE_SCREEN_PAGES[slug].spec)) {
        if (!item.to) continue;
        const [path = '', anchor] = item.to.split('#');
        if (path === '') expect(anchorsOf(GUIDE_SCREEN_PAGES[slug].spec).has(anchor ?? ''), `${slug} ${item.id} → ${item.to}`).toBe(true);
        else if (path === '/guide') expect(GUIDE_PARTS as readonly string[], item.to).toContain(anchor);
        else if (path.startsWith('/guide/')) {
          const target = GUIDE_SCREEN_PAGES[path.slice(7) as keyof typeof GUIDE_SCREEN_PAGES];
          expect(target, item.to).toBeDefined();
          if (anchor) expect(anchorsOf(target.spec).has(anchor), `${slug} ${item.id} → ${item.to}`).toBe(true);
        }
      }
    });
  }

  it('every `columns` key of a screen\'s tables is named by a row of that page or skipped with a reason', () => {
    const keysUnder = (source: string) => {
      const [ns = '', ...path] = source.split('.');
      const prefix = path.length ? `${source}.` : `${ns}.`;
      return leaves(catalog(vi, ns) ?? {}, `${ns}.`).filter((key) => key.startsWith(prefix) && key.split('.').includes('columns'));
    };
    const owned = new Set<string>();
    for (const slug of GUIDE_SCREEN_SLUGS) {
      const page = GUIDE_SCREEN_PAGES[slug];
      const named = new Set(labelsOf(page.spec).map((l) => l.key as string));
      const skipped = SKIPPED_COLUMNS[slug] ?? {};
      const keys = page.columnSources.flatMap(keysUnder);
      keys.forEach((key) => owned.add(key));
      expect(keys.filter((key) => !named.has(key) && !skipped[key]), `${slug}: columns without a guide row`).toEqual([]);
      expect(Object.keys(skipped).filter((key) => !keys.includes(key) || named.has(key)), `${slug}: stale skips`).toEqual([]);
    }
    // A new table in one of these namespaces must be given to a page (its prefix in `columnSources`).
    const namespaces = new Set(Object.values(GUIDE_SCREEN_PAGES).flatMap((p) => p.columnSources.map((s) => s.split('.')[0]!)));
    const all = [...namespaces].flatMap(keysUnder);
    expect(all.length).toBeGreaterThan(50);
    expect(all.filter((key) => !owned.has(key)), 'columns keys no page owns').toEqual([]);
  });

  it('no ICU sample of a label is text of one language (the English guide would show it)', () => {
    const samples = Object.entries(GUIDE_SCREEN_PAGES).flatMap(([slug, page]) =>
      labelsOf(page.spec).flatMap((label) =>
        Object.entries(label.values ?? {}).flatMap(([name, value]) => (typeof value === 'string' && !isNeutralSample(value) ? [`${slug} ${label.key} {${name}}: ${value}`] : [])),
      ),
    );
    expect(samples).toEqual([]);
    expect(isNeutralSample('Hoa')).toBe(false);
    expect(isNeutralSample('Answers from Vi')).toBe(false);
    expect(isNeutralSample('2026-12-02 00:49')).toBe(true);
  });
});
