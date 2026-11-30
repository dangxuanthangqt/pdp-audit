// The results.json contract of the image check (Python `checks/image_desc.py` CHECK_KEYS, CHECK_LABELS,
// OBSERVATION_KEYS, GRADES; docs/image-check/IMAGE_DESC_CHECK.md "results.json schema"). The labels are the ones the
// image row shows (lib/views/image-row.ts), so there is one list.

import { z } from 'zod';
import { FAIL, MANUAL, PASS } from '@/lib/checks/model';
import { IMAGE_CHECK_LABELS } from '@/lib/views/image-row';

/** `CHECK_LABELS`: the six per-aspect verdicts, in Python order. */
export const CHECK_LABELS: Readonly<Record<string, string>> = IMAGE_CHECK_LABELS;
/** `CHECK_KEYS`. */
export const CHECK_KEYS: readonly string[] = Object.keys(CHECK_LABELS);
/** `OBSERVATION_KEYS`: recorded, never graded. */
export const OBSERVATION_KEYS = ['removable_badge', 'loooooong_size', 'ornament_type_seen'] as const;
/** `GRADES`. */
export const GRADES = [PASS, FAIL, MANUAL] as const;
export type Grade = (typeof GRADES)[number];

export const isGrade = (v: unknown): v is Grade => (GRADES as readonly unknown[]).includes(v);
export const isCheckKey = (v: unknown): v is string => typeof v === 'string' && CHECK_KEYS.includes(v);

/** Top level of a results file: an object with a `results` list; every other key is optional and kept as given. */
export const ResultsFile = z.looseObject({ results: z.array(z.unknown()) });
export type ResultsFile = z.infer<typeof ResultsFile>;

/** One validated result, in the key order Python stores it (`image_checks.result`). */
export interface CleanResult {
  handle: string;
  sku: unknown;
  status: Grade;
  checks: Record<string, { status: Grade; reason: string }>;
  observations: Record<string, unknown>;
  summary: string;
  fingerprint: unknown;
  collection?: unknown;
}

/** `_overall(checks)`: the worst of the checks. */
export function overallOf(checks: Record<string, { status: Grade }>): Grade {
  const sts = new Set(Object.values(checks).map((c) => c.status));
  return sts.has(FAIL) ? FAIL : sts.has(MANUAL) ? MANUAL : PASS;
}
