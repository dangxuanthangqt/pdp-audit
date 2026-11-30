// Payloads of the two image-check jobs, validated by the routes, the CLI and again by the worker (the payload comes
// back from the jobs table). Normalised by the schema (defaults filled, keys in schema order), so the same request
// from the web and the CLI is one job and the queue refuses the duplicate.

import { z } from 'zod';
import { Handle } from '@/lib/jobs/job-types';
import { isQueueRelative } from './queue-paths';

export const IMAGE_JOB_TYPES = ['image-prepare', 'image-import'] as const;
export type ImageJobType = (typeof IMAGE_JOB_TYPES)[number];

/** Python `image-batch -c <collection> [--handle …] [--recheck] [--no-sentiment | --only-sentiment] [--limit] [--width]`. */
export const ImagePreparePayload = z.strictObject({
  collection: Handle,
  /** Also the page's bubble collections, each product once (new). */
  bubbles: z.boolean().default(false),
  /** Only these products of the collection(s). */
  handles: z.array(Handle).min(1).max(5000).nullable().default(null),
  /** Only products never checked or changed since their check (Python default); false = `--recheck`. */
  onlyChanged: z.boolean().default(true),
  sentiment: z.enum(['all', 'only', 'exclude']).default('all'),
  limit: z.number().int().min(1).max(10_000).nullable().default(null),
  width: z.number().int().min(100).max(2048).default(600),
});
export type ImagePreparePayload = z.output<typeof ImagePreparePayload>;

/** A results `.json` file or a batch folder, relative to the AI queue (`xmas` or `xmas/results/part-1.json`). */
export const ImageImportPayload = z.strictObject({
  path: z.string().min(1).max(500).refine(isQueueRelative, 'not a path inside the AI queue (relative, no "..")'),
});
export type ImageImportPayload = z.output<typeof ImageImportPayload>;

const SCHEMAS = { 'image-prepare': ImagePreparePayload, 'image-import': ImageImportPayload } as const;

/** The payload as the worker reads it; a bad one fails the job with every issue. */
export function imageJobPayload<T extends ImageJobType>(type: T, payload: unknown): z.output<(typeof SCHEMAS)[T]> {
  const r = SCHEMAS[type].safeParse(payload ?? {});
  if (!r.success) throw new Error(`Invalid ${type} job payload: ${r.error.issues.map((i) => `${i.path.join('.') || '(payload)'}: ${i.message}`).join('; ')}`);
  return r.data as z.output<(typeof SCHEMAS)[T]>;
}
