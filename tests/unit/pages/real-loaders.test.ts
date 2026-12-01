// Loaders that read tables and files the app owns (no read model): sources/jobs, settings, rules, reports. Run against a
// throwaway data dir; the invalid-rules cases use a rule source with a broken unit, or a throwaway copy of rules/ and config/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadReports } from '@/components/features/rules-reports/load-reports';
import { loadRulesView } from '@/components/features/rules-reports/load-rules';
import { slug as seasonSlug } from '@/lib/season/seasons';
import { loadSettings } from '@/components/features/settings/load-settings';
import { loadSources } from '@/components/features/sources/load-sources';
import { parseRateLimitLog } from '@/components/features/sources/rate-limit-log';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { enqueueJob } from '@/lib/db/jobs-repo';
import { LEGACY_RULE_COPIES } from '@/lib/rules/legacy/legacy-rule-copies';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { brokenThresholdsSource } from '../../fixtures/rules-standard/broken-unit';
import { readGoldenJson } from '../../helpers/golden-fixtures';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';

let dataDir = '';
const env = { ...process.env };

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-pages-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...env };
  vi.restoreAllMocks();
});

const LOG_LINE = (time: string, url: string) => `${time}\tHTTP 429\t${url}\tserver=cloudflare\tcf-ray=abc123-SIN\tretry-after=30\tbody='Too Many Requests'\n`;

describe('429 log parser', () => {
  it('reads the TSV evidence lines, newest first, and skips garbage', () => {
    const text = LOG_LINE('2026-11-17T10:00:00', 'https://www.lovepop.com/a') + 'not a log line\n' + LOG_LINE('2026-11-17T11:00:00', 'https://www.lovepop.com/b');
    const { entries, total } = parseRateLimitLog(text);
    expect(total).toBe(2);
    expect(entries.map((e) => e.url)).toEqual(['https://www.lovepop.com/b', 'https://www.lovepop.com/a']);
    expect(entries[0]).toMatchObject({ status: '429', server: 'cloudflare', cfRay: 'abc123-SIN', retryAfter: '30', body: "'Too Many Requests'" });
  });

  it('caps the rows shown but still counts every entry', () => {
    const text = Array.from({ length: 80 }, (_, i) => LOG_LINE(`2026-11-17T10:${String(i % 60).padStart(2, '0')}:00`, `https://x/${i}`)).join('');
    const { entries, total } = parseRateLimitLog(text, 50);
    expect(entries).toHaveLength(50);
    expect(total).toBe(80);
  });
});

describe('loadSources', () => {
  it('is an empty but valid state on a fresh database with no 429 log', async () => {
    const r = await loadSources();
    expect(r).toMatchObject({ state: 'ok', data: { jobs: [], imports: [], rateLimits: [], rateLimitTotal: 0 } });
  });

  it('lists jobs newest first with their progress and error, the Odoo imports with warnings, and the 429 log', async () => {
    const { db, sqlite } = getDbHandle();
    const first = enqueueJob(db, { type: 'catalog' }, '2026-11-17T09:00:00');
    const second = enqueueJob(db, { type: 'scan', payload: { handle: 'x' } }, '2026-11-17T10:00:00');
    sqlite.prepare("UPDATE jobs SET status='failed', error='lovepop.com blocked the tool (429)', finished_at='2026-11-17T10:01:00' WHERE id=?").run(second);
    sqlite.prepare("INSERT INTO odoo_imports(stored_path, original_name, uploaded_at, row_count, warnings, status) VALUES('p','odoo.xlsx','2026-11-17T08:00:00',1200,?, 'valid')").run(JSON.stringify(['3 SKUs have no price']));
    fs.mkdirSync(path.join(dataDir, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'logs', 'rate_limits.log'), LOG_LINE('2026-11-17T10:00:30', 'https://www.lovepop.com/collections/x'));

    const r = await loadSources();
    if (r.state !== 'ok') throw new Error('expected ok');
    expect(r.data.jobs.map((j) => j.id)).toEqual([second, first]);
    expect(r.data.jobs[0]).toMatchObject({ type: 'scan', status: 'failed', error: 'lovepop.com blocked the tool (429)' });
    expect(r.data.imports[0]).toMatchObject({ original_name: 'odoo.xlsx', status: 'valid', row_count: 1200, warnings: ['3 SKUs have no price'] });
    expect(r.data.rateLimitTotal).toBe(1);
  });
});

describe('loadReports', () => {
  it('returns the collections, the seasons of the config and the rows flagged "rule wrong" with their product', async () => {
    const { sqlite } = getDbHandle();
    sqlite.prepare("INSERT INTO collections(handle, title) VALUES('xmas','Christmas')").run();
    sqlite.prepare("INSERT INTO products(handle, sku, title) VALUES('moose','LP16002','Christmas Moose')").run();
    sqlite.prepare("INSERT INTO reviews(product_key, check_item, review_status, note, rule_wrong, updated_at) VALUES('LP16002','price','NEEDS_FIX','price list is old',1,'2026-11-17T10:00:00')").run();
    sqlite.prepare("INSERT INTO reviews(product_key, check_item, review_status, rule_wrong) VALUES('LP16001','price','OK',0)").run();
    const r = await loadReports();
    if (r.state !== 'ok') throw new Error('expected ok');
    expect(r.data.collections).toEqual([{ handle: 'xmas', title: 'Christmas' }]);
    expect(r.data.seasons.find((s) => s.occasion === 'Christmas')).toEqual({ slug: 'christmas', occasion: 'Christmas' });
    expect(r.data.ruleWrong).toEqual([{ key: 'LP16002', item: 'price', note: 'price list is old', reviewStatus: 'NEEDS_FIX', updatedAt: '2026-11-17T10:00:00', handle: 'moose', title: 'Christmas Moose' }]);
  });
});

describe('season slug (phase 05 helper, Python seasons.slug)', () => {
  it('matches every golden slug case', () => {
    const cases = readGoldenJson<{ slug_cases: { text: string; slug: string }[] }>('season-golden.json').slug_cases;
    expect(cases.length).toBeGreaterThan(5);
    for (const c of cases) expect(seasonSlug(c.text)).toBe(c.slug);
  });
});

describe('loadSettings', () => {
  it('reports the secret header state only, never its name or value', async () => {
    process.env.CF_SECRET_HEADER_NAME = 'X-Bypass-Token';
    process.env.CF_SECRET_HEADER_VALUE = 'super-secret-value-123';
    const set = await loadSettings();
    if (set.state !== 'ok') throw new Error('expected ok');
    expect(set.data.secretHeader).toBe('configured');
    expect(JSON.stringify(set)).not.toContain('super-secret-value-123');
    expect(JSON.stringify(set)).not.toContain('X-Bypass-Token');

    delete process.env.CF_SECRET_HEADER_NAME;
    delete process.env.CF_SECRET_HEADER_VALUE;
    const none = await loadSettings();
    expect(none).toMatchObject({ state: 'ok', data: { secretHeader: 'not_set' } });

    process.env.CF_SECRET_HEADER_NAME = 'bad name with spaces';
    process.env.CF_SECRET_HEADER_VALUE = 'v';
    expect(await loadSettings()).toMatchObject({ data: { secretHeader: 'invalid' } });
  });

  it('shows the store URL, the rate, the Odoo column mapping and the thresholds from the rules in use', async () => {
    delete process.env.LOVEPOP_BASE_URL;
    const r = await loadSettings();
    if (r.state !== 'ok') throw new Error('expected ok');
    expect(r.data.storeUrl).toBe('https://www.lovepop.com');
    expect(r.data.requestsPerSecond).toBe(2);
    expect(r.data.odooColumns).toContainEqual(['sku', 'default_code']);
    expect(r.data.thresholds).toEqual({ oldSkuMax: 5000, wreathNewMin: 5000 });
    expect(r.data.ruleErrors).toEqual([]);
  });
});

describe('loadRulesView (the Python source of the rules until the cutover)', () => {
  it('lists the Python copies, valid, with their YAML text and edit time', async () => {
    const r = await loadRulesView();
    if (r.state !== 'ok') throw new Error('expected ok');
    expect(r.data.map((f) => f.path).sort()).toEqual(Object.values(LEGACY_RULE_COPIES).sort());
    expect(r.data.every((f) => f.errors.length === 0 && f.text && f.modified)).toBe(true);
  });

  it('a broken unit in the rules in use does not touch the copies: the error is the rules\' own (settings page, banner)', async () => {
    const source = brokenThresholdsSource();
    setDefaultRuleSourceForTests(() => source);
    try {
      const r = await loadRulesView();
      if (r.state !== 'ok') throw new Error('expected ok');
      expect(r.data.every((f) => f.errors.length === 0)).toBe(true);
      const settings = await loadSettings();
      if (settings.state !== 'ok') throw new Error('expected ok');
      expect(settings.data.ruleErrors).toEqual(['shared/thresholds › old_sku_max: Invalid input: expected number, received string']);
      expect(settings.data.thresholds).toBeNull();
      expect(settings.data.odooColumns).toContainEqual(['sku', 'default_code']); // the Odoo column table is a unit of its own
    } finally {
      setDefaultRuleSourceForTests(importedRuleSource);
    }
  });

  it('a broken copy is shown with its error lines instead of throwing, and keeps the others valid', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-'));
    try {
      for (const dir of ['rules', 'config']) fs.cpSync(path.join(process.cwd(), dir), path.join(root, dir), { recursive: true });
      fs.appendFileSync(path.join(root, 'config', 'settings.yaml'), '\nold_sku_maxx: 1\n');
      vi.spyOn(process, 'cwd').mockReturnValue(root);
      const r = await loadRulesView();
      if (r.state !== 'ok') throw new Error('expected ok');
      const bad = r.data.filter((f) => f.errors.length);
      expect(bad.map((f) => f.path)).toEqual(['config/settings.yaml']);
      expect(bad[0]!.errors[0]).toMatch(/^config\/settings\.yaml: /);
      expect(bad[0]!.text).toContain('old_sku_maxx');
    } finally {
      vi.restoreAllMocks();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

