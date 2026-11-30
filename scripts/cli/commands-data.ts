// CLI data commands (Python cli.py cmd_odoo, cmd_collections, cmd_catalog, cmd_status, cmd_export). Work that touches
// the site or an Odoo workbook runs as a job on the shared queue; status and export only read the database.

import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { desc, isNotNull } from 'drizzle-orm';
import { collections } from '@/lib/db/schema/catalog';
import { buildWorkbook, scannedCollections } from '@/lib/export/build-workbook';
import { reportFailure, resultOf, type CliCommand } from '@/lib/jobs/cli-runner';
import { collectionHandleFrom } from '@/lib/fetch/storefront';
import { getMeta } from '@/lib/scan/meta';

type OdooSummary = { total: number; active_online: number; licensed: number; by_configuration: [string | null, number][] };

const odoo: CliCommand = {
  name: 'odoo',
  help: 'odoo [--force]  Load the current Odoo export (latest upload, else the newest .xlsx in data/odoo) and show counts',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: { force: { type: 'boolean', default: false } } });
    const job = await ctx.runJob('odoo-load', { force: values.force, upload: null });
    const code = reportFailure(ctx, job, 'ODOO LOAD FAILED');
    if (code !== null) return code;
    const r = resultOf<{ message: string; summary: OdooSummary }>(job!);
    ctx.print(r.message);
    ctx.print(`Products in export: ${r.summary.total}`);
    ctx.print(`Active on Online Store: ${r.summary.active_online}  (licensed by x_taxonomy_license: ${r.summary.licensed})`);
    ctx.print('By configuration (active on Online Store):');
    for (const [cfg, n] of r.summary.by_configuration) ctx.print(`  ${String(n).padStart(6)}  ${cfg ?? 'None'}`);
    return 0;
  },
};

const collectionsCmd: CliCommand = {
  name: 'collections',
  help: 'collections  Refresh the list of all collections on the site (and the home-page links)',
  async run(_args, ctx) {
    const job = await ctx.runJob('catalog', { collectionsOnly: true });
    const code = reportFailure(ctx, job, 'COLLECTIONS FAILED');
    if (code !== null) return code;
    ctx.print(resultOf<{ message: string }>(job!).message);
    return 0;
  },
};

const refreshCatalog: CliCommand = {
  name: 'refresh-catalog',
  help: 'refresh-catalog  Refresh the collection list and the catalog index (all products, JSON only)',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: { verbose: { type: 'boolean', short: 'v', default: false } } });
    ctx.print('Refreshing catalog index (all products, JSON only) ...');
    const t0 = Date.now();
    const job = await ctx.runJob('catalog', { collectionsOnly: false }, { verbose: values.verbose });
    const code = reportFailure(ctx, job, 'CATALOG FAILED');
    if (code !== null) return code;
    const r = resultOf<{ products: number; not_in_odoo: number | null; odoo_problem: string | null }>(job!);
    ctx.print(`Catalog index: ${r.products} products in ${Math.round((Date.now() - t0) / 1000)}s`);
    if (r.odoo_problem) ctx.print(`ODOO PROBLEM: ${r.odoo_problem}`);
    else ctx.print(`Products on the site not found in Odoo: ${r.not_in_odoo}`);
    return 0;
  },
};

const status: CliCommand = {
  name: 'status',
  help: 'status  Show data freshness and scanned collections',
  async run(_args, ctx) {
    const g = (k: string) => getMeta(ctx.handle.db, k) || 'never';
    ctx.print(`Odoo export:     ${g('odoo_source')} (loaded ${g('odoo_loaded_at')})`);
    ctx.print(`Catalog index:   ${g('catalog_count')} products, refreshed ${g('catalog_refreshed_at')}`);
    ctx.print(`Collection list: refreshed ${g('collections_refreshed_at')}`);
    const rows = ctx.handle.db.select({ handle: collections.handle, count: collections.productCount, at: collections.lastScannedAt })
      .from(collections).where(isNotNull(collections.lastScannedAt)).orderBy(desc(collections.lastScannedAt)).all();
    ctx.print(`Scanned collections: ${rows.length}`);
    for (const r of rows) ctx.print(`  ${r.at}  ${String(r.count ?? '').padStart(4)}  ${r.handle}`);
    return 0;
  },
};

const exportCmd: CliCommand = {
  name: 'export',
  help: 'export [-c <collection>] [-o <file>]  Export results to Excel (one collection, or all scanned collections)',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: { collection: { type: 'string', short: 'c' }, out: { type: 'string', short: 'o' } } });
    const handles = values.collection ? [collectionHandleFrom(values.collection)] : scannedCollections(ctx.handle);
    if (!handles.length) {
      ctx.print('Nothing to export: no collection has been scanned yet.');
      return 1;
    }
    const content = await buildWorkbook(ctx.handle, handles.map((h) => [h, null]));
    const out = values.out ?? (values.collection ? `pdp-audit-${handles[0]}.xlsx` : 'pdp-audit-all.xlsx');
    fs.writeFileSync(out, content);
    ctx.print(`Saved ${out} (${handles.length} collection${handles.length > 1 ? 's' : ''})`);
    return 0;
  },
};

export const dataCommands: CliCommand[] = [odoo, collectionsCmd, refreshCatalog, status, exportCmd];
