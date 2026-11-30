// Schema for rules/description_rules.yaml (docs/business-rules/DESCRIPTION_RULES.md). Every key is optional: the
// Python checker reads each with `.get(...)` and its own default, and tests build partial configs.

import { z } from 'zod';

export const DescriptionRules = z.strictObject({
  /** D1: words a description paragraph needs (Python default 12). */
  min_paragraph_words: z.number().int().positive().optional(),
  /** D2: single-card configurations that never carry Cover/Inside lines. */
  cover_inside_exempt: z.array(z.string()).optional(),
  /** D2: configurations whose OLD cards (SKU number <= old_sku_max) are not flagged. */
  cover_inside_old_exempt: z.array(z.string()).optional(),
  /** D2: configurations that use one "Front:" line instead of Cover/Inside. */
  front_required: z.array(z.string()).optional(),
  /** D2: other configurations that must carry Cover/Inside. */
  cover_inside_extra: z.array(z.string()).optional(),
  /** D3: words accepted by the spell check (case-insensitive). */
  spell_whitelist: z.array(z.string()).optional(),
  /** Filled from config/settings.yaml by the runner when the file does not set it. */
  old_sku_max: z.number().int().optional(),
});

/** Python: `dict(load_yaml(...) or {})`. */
export const DescriptionRulesFile = z.preprocess((v) => v ?? {}, DescriptionRules);

export type DescriptionRules = z.output<typeof DescriptionRules>;
