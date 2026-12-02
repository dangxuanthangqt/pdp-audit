// What a running scan writes into `jobs.progress_message` (JSON, `v: 1`) so the UI can show the product being processed.
// The message comes from the database, so it is validated here, never trusted. Every other job type keeps writing plain
// strings; those, a broken JSON and an unknown version all parse to null and are shown as plain text.

import { z } from 'zod';

const count = z.number().int().nonnegative();
/** Longest text a message may carry: it comes from the database and ends up on screen, so a longer one is not trusted. */
const text = z.string().max(300);
/** The producer (scan loop) cuts a product title to this, well inside the schema's limit. */
export const DETAIL_TITLE_MAX = 120;

export const scanProgressDetailSchema = z.object({
  v: z.literal(1),
  handle: text,
  /** Only when the scan loop already has it (the collection list read before the PDPs). */
  sku: text.optional(),
  title: text.optional(),
  /** `cache`: the PDP HTML was young enough; `network`: lovepop.com was asked. */
  source: z.enum(['cache', 'network']).optional(),
  /** What this product's PDP gave. */
  outcome: z.enum(['ok', 'html_error', 'flash_sale']),
  /** Counters of the whole scan so far, this product included. */
  done: count,
  errors: count,
  flash_sale: count,
  not_in_odoo: count,
});
export type ScanProgressDetail = z.infer<typeof scanProgressDetailSchema>;

/** The detail when `message` is a valid v1 JSON object; null for plain text, broken JSON or another version. */
export function parseProgressDetail(message: string | null | undefined): ScanProgressDetail | null {
  if (!message || !message.startsWith('{')) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(message);
  } catch {
    return null;
  }
  const parsed = scanProgressDetailSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
