// CLI scan / check (Python cli.py cmd_scan, cmd_check, _run_checks). The scan runs as a job (online, or --offline:
// no lovepop.com request); the report is printed like Python's: the summary, status counts per check, then the
// issues (first 40 unless --all).

import { parseArgs } from 'node:util';
import { and, inArray } from 'drizzle-orm';
import { PASS, SKIPPED } from '@/lib/checks/model';
import { checkResults } from '@/lib/db/schema/results';
import { products } from '@/lib/db/schema/catalog';
import { DESC_ITEM_LABELS, NAME_ITEM_LABELS, PRICE_ITEM_LABELS } from '@/lib/domain/check-items';
import { collectionHandleFrom } from '@/lib/fetch/storefront';
import { reportFailure, resultOf, type CliCommand, type CliContext } from '@/lib/jobs/cli-runner';
import type { CheckRunSummary } from '@/lib/jobs/job-results';
import { getMeta } from '@/lib/scan/meta';
import { configurationsByCount, type ScanSummary } from '@/lib/scan/scan-summary';

const ONLY = ['price', 'name', 'desc'] as const;
type Only = (typeof ONLY)[number];
const SECTIONS: [Only, string, Readonly<Record<string, string>>][] = [
  ['price', 'Price checks', PRICE_ITEM_LABELS], ['name', 'Name checks', NAME_ITEM_LABELS], ['desc', 'Description checks', DESC_ITEM_LABELS],
];

const list = (xs: string[], n?: number) => (xs.length ? ` -> ${(n ? xs.slice(0, n) : xs).join(', ')}` : '');
const onlyOf = (v: string | undefined): Only | null => {
  if (v === undefined) return null;
  if (!(ONLY as readonly string[]).includes(v)) throw new Error(`--only must be one of ${ONLY.join(', ')}`);
  return v as Only;
};

function printSummary(ctx: CliContext, s: ScanSummary, handle: string, seconds: number, pdp: boolean): void {
  ctx.print(`\n== ${s.title || handle} (${handle}) ==`);
  ctx.print(`Products in collection: ${s.products}   (${s.requests} requests, ${seconds}s)`);
  if (s.gridError) ctx.print(`Live grid: ${s.gridError}`);
  else if (s.constructorId) {
    ctx.print(`Live page grid: Constructor collection '${s.constructorId}'; Shopify collection has ${s.shopifyCount} products`);
    ctx.print(`  Only on the live page: ${s.gridOnly.length}${list(s.gridOnly, 20)}`);
    ctx.print(`  In Shopify, not on the live page: ${s.shopifyOnly.length}${list(s.shopifyOnly)}`);
  }
  ctx.print(`Joined with Odoo: ${s.inOdoo}`);
  ctx.print(`Not in Odoo export: ${s.notInOdoo.length}${list(s.notInOdoo, 10)}`);
  if (s.notActiveInOdoo.length) ctx.print(`On the site but not Active/Online Store in Odoo: ${s.notActiveInOdoo.length}${list(s.notActiveInOdoo, 10)}`);
  ctx.print(`Multiple variants: ${s.multiVariant.length}${list(s.multiVariant)}`);
  if (pdp) {
    ctx.print(`Flash Sale badge: ${s.flashSale.length}${list(s.flashSale, 20)}`);
    if (s.htmlErrors.length) ctx.print(`PDP fetch errors: ${s.htmlErrors.length} -> ${s.htmlErrors.slice(0, 5).join('; ')}`);
  }
  ctx.print(`Skipped configurations (not audited): ${s.skippedConfig}`);
  ctx.print('By configuration:');
  for (const [cfg, n] of configurationsByCount(s)) ctx.print(`  ${String(n).padStart(5)}  ${cfg}`);
}

/** _run_checks: counts per check, then the issues of the products this run checked, from the stored results. */
function printChecks(ctx: CliContext, run: CheckRunSummary, only: Only | null, showAll: boolean): void {
  if (getMeta(ctx.handle.db, 'catalog_refreshed_at') === null) {
    ctx.print("\nNote: no catalog index yet – peer-mode prices and duplicate titles need 'refresh-catalog' first.");
  }
  for (const [key, changes] of run.reopened) ctx.print(`Re-opened ${key} (changed since Done): ${changes.join('; ')}`);
  if (run.done_skipped) ctx.print(`Done products not re-checked: ${run.done_skipped}`);
  const sections = SECTIONS.filter(([area]) => only === null || only === area);
  for (const [, title, labels] of sections) {
    ctx.print(`\n== ${title} ==`);
    for (const [item, label] of Object.entries(labels)) {
      const c = run.counts[item] ?? {};
      ctx.print(`  ${label.padEnd(22)} ${Object.keys(c).sort().map((st) => `${st} ${c[st]}`).join('  ')}`);
    }
  }
  const handles = run.checked_handles;
  const order = new Map(handles.map((h, i) => [h, i]));
  const info = new Map(ctx.handle.db.select({ handle: products.handle, sku: products.sku, title: products.title }).from(products)
    .where(inArray(products.handle, handles.length ? handles : [''])).all().map((p) => [p.handle, p]));
  for (const [, title, labels] of sections) {
    const items = Object.keys(labels);
    const rows = handles.length ? ctx.handle.db.select().from(checkResults)
      .where(and(inArray(checkResults.handle, handles), inArray(checkResults.checkItem, items))).all()
      .filter((r) => r.status !== PASS && r.status !== SKIPPED)
      .sort((a, b) => order.get(a.handle)! - order.get(b.handle)! || items.indexOf(a.checkItem) - items.indexOf(b.checkItem)) : [];
    if (!rows.length) continue;
    ctx.print(`\n${title} – issues (${rows.length})${showAll ? '' : ' – first 40, use --all for every row'}:`);
    for (const r of showAll ? rows : rows.slice(0, 40)) {
      const p = info.get(r.handle);
      ctx.print(`  [${r.status}] ${(p?.sku ?? r.handle).padEnd(9)} ${labels[r.checkItem]}: ${r.reason ?? ''}`);
      ctx.print(`             ${p?.title ?? ''}`);
    }
  }
}

const scan: CliCommand = {
  name: 'scan',
  help: 'scan -c <collection> [--offline] [--grid-id <id>] [--no-pdp] [--only price|name|desc] [--all] [-v]  Scan one collection, then check it',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: {
      collection: { type: 'string', short: 'c' }, offline: { type: 'boolean', default: false }, 'grid-id': { type: 'string' },
      'no-pdp': { type: 'boolean', default: false }, only: { type: 'string' }, all: { type: 'boolean', default: false },
      verbose: { type: 'boolean', short: 'v', default: false },
    } });
    if (!values.collection) throw new Error('scan needs --collection / -c');
    const handle = collectionHandleFrom(values.collection);
    const gridId = values['grid-id'] ? collectionHandleFrom(values['grid-id']) : null;
    const only = onlyOf(values.only);
    ctx.print(`Scanning collection '${handle}'${values.offline ? ' (offline: no lovepop.com requests)' : ''} ...`);
    const t0 = Date.now();
    const job = await ctx.runJob('scan', { handle, offline: values.offline, gridId, fetchPdp: !values['no-pdp'], only }, { verbose: values.verbose });
    const code = reportFailure(ctx, job, 'SCAN FAILED');
    if (code !== null) return code;
    const r = resultOf<{ summary: ScanSummary; check: CheckRunSummary; fetch_pdp: boolean }>(job!);
    printSummary(ctx, r.summary, handle, Math.round((Date.now() - t0) / 1000), r.fetch_pdp);
    printChecks(ctx, r.check, only, values.all);
    return 0;
  },
};

const check: CliCommand = {
  name: 'check',
  help: 'check -c <collection> [--only price|name|desc] [--all]  Re-run the checks on a scanned collection (no fetching)',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: {
      collection: { type: 'string', short: 'c' }, only: { type: 'string' }, all: { type: 'boolean', default: false },
    } });
    if (!values.collection) throw new Error('check needs --collection / -c');
    const handle = collectionHandleFrom(values.collection);
    const only = onlyOf(values.only);
    const job = await ctx.runJob('check', { handle, only });
    const code = reportFailure(ctx, job, 'CHECK FAILED');
    if (code !== null) return code;
    printChecks(ctx, resultOf<{ check: CheckRunSummary }>(job!).check, only, values.all);
    return 0;
  },
};

export const scanCommands: CliCommand[] = [scan, check];
