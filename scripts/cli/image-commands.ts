// CLI image-status / image-batch / image-import (Python cli.py cmd_image_status, cmd_image_batch, cmd_image_import).
// image-status only reads; image-batch and image-import are jobs on the shared queue (image-prepare, image-import).

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import type { PartInfo } from '@/lib/image-check/batch-files';
import { SMALL_BATCH } from '@/lib/image-check/batch-files';
import { ImageImportPayload, ImagePreparePayload } from '@/lib/image-check/job-payloads';
import { QueuePathRefused, toQueueRelative } from '@/lib/image-check/queue-paths';
import type { SkipCounts } from '@/lib/image-check/select';
import { imageStatus } from '@/lib/image-check/status';
import { collectionHandleFrom } from '@/lib/fetch/storefront';
import { resultOf, type CliCommand, type CliContext } from '@/lib/jobs/cli-runner';
import type { JobRow } from '@/lib/db/schema/jobs';

const issuesOf = (e: z.ZodError) => e.issues.map((i) => `${i.path.join('.') || 'options'}: ${i.message}`).join('; ');

/** A failed job prints its error as Python prints the exception text; exit 1. */
function failed(ctx: CliContext, job: JobRow | null): number | null {
  if (job === null) return 2;
  if (job.status === 'done') return null;
  ctx.print(job.error ?? 'unknown error');
  return 1;
}

const imageStatusCommand: CliCommand = {
  name: 'image-status',
  help: 'image-status -c <collection> [--no-bubbles]  Image-check progress for a page and its bubbles (what is left)',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: { collection: { type: 'string', short: 'c' }, 'no-bubbles': { type: 'boolean', default: false } } });
    if (!values.collection) throw new Error('image-status needs --collection / -c');
    const s = imageStatus(ctx.handle, collectionHandleFrom(values.collection), { bubbles: !values['no-bubbles'] });
    ctx.print(`${s.collection}${s.bubbles ? ' + bubbles' : ''}: ${s.products} products, ${s.checked} image-checked, ${s.pending} pending ` +
      `(${s.pending_sentiment} sentiment sets, ${s.pending_other} others)`);
    for (const c of s.collections) ctx.print(`  ${c.handle.padEnd(45)} ${String(c.products).padStart(5)} products  ${String(c.pending).padStart(5)} pending`);
    return 0;
  },
};

function intOption(name: string, v: string | undefined): number | null {
  if (v === undefined) return null;
  if (!/^-?\d+$/.test(v.trim())) throw new Error(`--${name} must be a whole number, not ${JSON.stringify(v)}`);
  return Number(v);
}

function handlesOf(listed: string[] | undefined, file: string | undefined): string[] | null {
  const hs = [...(listed ?? [])];
  if (file) hs.push(...fs.readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  return hs.length ? hs : null;
}

type PrepareResult = { message: string; skipped: SkipCounts; image_errors: string[]; image_error_count: number; parts: PartInfo[];
  products: number; manifest_path: string; results_dir: string };

const imageBatchCommand: CliCommand = {
  name: 'image-batch',
  help: 'image-batch -c <collection> [--limit N] [--handle H …] [--handles-file F] [--recheck] [--no-sentiment | --only-sentiment] ' +
    '[--width 600] [--bubbles] [-v]  Download the images of a scanned collection for the image check (ai-queue/<collection>/)',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: {
      collection: { type: 'string', short: 'c' }, limit: { type: 'string' }, handle: { type: 'string', multiple: true },
      recheck: { type: 'boolean', default: false }, 'handles-file': { type: 'string' }, 'no-sentiment': { type: 'boolean', default: false },
      'only-sentiment': { type: 'boolean', default: false }, width: { type: 'string' }, 'only-pending': { type: 'boolean', default: false },
      bubbles: { type: 'boolean', default: false }, verbose: { type: 'boolean', short: 'v', default: false },
    } });
    if (!values.collection) throw new Error('image-batch needs --collection / -c');
    if (values['no-sentiment'] && values['only-sentiment']) throw new Error('--no-sentiment and --only-sentiment cannot be combined');
    const parsed = ImagePreparePayload.safeParse({
      collection: collectionHandleFrom(values.collection), bubbles: values.bubbles, handles: handlesOf(values.handle, values['handles-file']),
      onlyChanged: !values.recheck, sentiment: values['no-sentiment'] ? 'exclude' : values['only-sentiment'] ? 'only' : 'all',
      limit: intOption('limit', values.limit), width: intOption('width', values.width) ?? 600,
    });
    if (!parsed.success) throw new Error(`image-batch: ${issuesOf(parsed.error)}`);
    const job = await ctx.runJob('image-prepare', parsed.data, { verbose: values.verbose });
    const code = failed(ctx, job);
    if (code !== null) return code;
    const r = resultOf<PrepareResult>(job!);
    const sk = r.skipped;
    ctx.print(r.message);
    ctx.print(`Left out: done ${sk.done}, configuration not audited ${sk.configuration}, already checked and unchanged ${sk.already_checked}, no images ${sk.no_images}`);
    if (r.image_error_count) ctx.print(`Image download problems: ${r.image_error_count} -> ${r.image_errors.slice(0, 5).join('; ')}`);
    if (r.parts.length) {
      ctx.print(`Parts for sub-agents: ${r.parts.length}`);
      for (const p of r.parts) ctx.print(`  ${p.file}: ${p.products} products, ${p.images_to_view} images to view`);
    } else if (r.products) ctx.print(`No parts: ${r.products} products, grade them from manifest.json (${SMALL_BATCH} or fewer)`);
    ctx.print(`Manifest: ${r.manifest_path}`);
    ctx.print(`Write results to: ${r.results_dir}${path.sep} (results.json, or part-N.json for part N)`);
    return 0;
  },
};

type ImportResult = { message: string; issues: { handle: string; sku: unknown; status: string; summary: string }[] };

const imageImportCommand: CliCommand = {
  name: 'image-import',
  help: 'image-import <results file or batch folder inside ai-queue/>  Store image vs description results (all files or none)',
  async run(args, ctx) {
    const { positionals } = parseArgs({ args, allowPositionals: true, options: {} });
    if (positionals.length !== 1) throw new Error('image-import needs the path of one results file or batch folder');
    let rel: string;
    try {
      rel = toQueueRelative(positionals[0]!);
    } catch (e) {
      if (!(e instanceof QueuePathRefused)) throw e;
      ctx.print(e.message);
      return 1;
    }
    const payload = ImageImportPayload.safeParse({ path: rel });
    if (!payload.success) throw new Error(`image-import: ${issuesOf(payload.error)}`);
    const job = await ctx.runJob('image-import', payload.data);
    const code = failed(ctx, job);
    if (code !== null) return code;
    const r = resultOf<ImportResult>(job!);
    ctx.print(r.message);
    for (const i of r.issues) ctx.print(`  [${i.status}] ${typeof i.sku === 'string' && i.sku ? i.sku : i.handle}: ${i.summary}`);
    return 0;
  },
};

export const imageCommands: CliCommand[] = [imageStatusCommand, imageBatchCommand, imageImportCommand];
